--!strict
--[[
    CameraAndAudioFeel.luau
    Client game-feel module for CRAWLSPACE: Appalachian Gothic Horror.
    Provides camera trauma shake, sprint FOV/bob feel, spatial 3D SFX via SoundService,
    and heartbeat/breathing pulse driven by TweenService + RunService.
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local Workspace = game:GetService("Workspace")

local CameraAndAudioFeel = {}

local LOCAL_PLAYER = Players.LocalPlayer
local RENDER_STEP_NAME = "CrawlspaceCameraAndAudioFeel"

local BASE_FOV = 70
local SPRINT_FOV = 78
local DEFAULT_HEARTBEAT_ID = "rbxassetid://9113870216"
local DEFAULT_BREATH_ID = "rbxassetid://9113870420"
local DEFAULT_VENT_CREAK_ID = "rbxassetid://9113870612"
local DEFAULT_STALKER_FOOTSTEP_ID = "rbxassetid://9113870824"

local isInitialized = false
local isSprintingState = false
local tensionLevel = 0 -- 0..1
local proximityTension = 0 -- 0..1 driven by monster distance curve
local DEFAULT_PROXIMITY_RANGE = 60

local shakeIntensity = 0
local shakeDuration = 0
local shakeElapsed = 0

local pulseTimer = 0
local sprintBobTimer = 0

local sfxGroup: SoundGroup? = nil
local heartbeatSound: Sound? = nil
local breathSound: Sound? = nil
local pulseValue: NumberValue? = nil

local connections: { RBXScriptConnection } = {}
local activeTweens: { Tween } = {}
local spatialAttachments: { Attachment } = {}

local function trackTween(tween: Tween): Tween
	table.insert(activeTweens, tween)
	local conn: RBXScriptConnection
	conn = tween.Completed:Connect(function()
		conn:Disconnect()
		local idx = table.find(activeTweens, tween)
		if idx then
			table.remove(activeTweens, idx)
		end
	end)
	table.insert(connections, conn)
	tween:Play()
	return tween
end

local function getEffectiveTension(): number
	return math.clamp(math.max(tensionLevel, proximityTension, if isSprintingState then 0.35 else 0), 0, 1)
end

local function triggerPulseBeat()
	local hb = heartbeatSound
	local br = breathSound
	local pv = pulseValue
	if not pv then
		return
	end

	local effectiveTension = getEffectiveTension()
	if effectiveTension <= 0.05 then
		return
	end

	if hb and hb.SoundId ~= "" then
		hb.Volume = 0.12 + effectiveTension * 0.48
		hb.PlaybackSpeed = 0.92 + effectiveTension * 0.38
		hb:Play()
	end

	if br and br.SoundId ~= "" and (isSprintingState or effectiveTension > 0.4) then
		br.Volume = 0.08 + effectiveTension * 0.32
		br.PlaybackSpeed = 0.95 + effectiveTension * 0.25
		if not br.IsPlaying then
			br:Play()
		end
	end

	-- TweenService pulse envelope for subtle camera FOV/zoom thump
	pv.Value = 0
	local peak = 0.6 + effectiveTension * 1.4
	local upTween = TweenService:Create(
		pv,
		TweenInfo.new(0.09, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
		{ Value = peak }
	)
	local downConn: RBXScriptConnection
	downConn = upTween.Completed:Connect(function(state: Enum.PlaybackState)
		downConn:Disconnect()
		if state == Enum.PlaybackState.Completed and pulseValue then
			trackTween(TweenService:Create(
				pulseValue,
				TweenInfo.new(0.24, Enum.EasingStyle.Sine, Enum.EasingDirection.Out),
				{ Value = 0 }
			))
		end
	end)
	table.insert(connections, downConn)
	trackTween(upTween)
end

local function onRenderStep(dt: number)
	local camera = Workspace.CurrentCamera
	if not camera then
		return
	end

	local offsetCFrame = CFrame.identity

	-- Trauma camera shake
	if shakeElapsed < shakeDuration and shakeIntensity > 0 then
		shakeElapsed += dt
		local alpha = 1 - math.clamp(shakeElapsed / shakeDuration, 0, 1)
		local decay = alpha * alpha
		local mag = shakeIntensity * decay

		local rx = (math.random() * 2 - 1) * mag * 0.045
		local ry = (math.random() * 2 - 1) * mag * 0.045
		local rz = (math.random() * 2 - 1) * mag * 0.06
		local px = (math.random() * 2 - 1) * mag * 0.12
		local py = (math.random() * 2 - 1) * mag * 0.12

		offsetCFrame = CFrame.new(px, py, 0) * CFrame.Angles(rx, ry, rz)
	elseif shakeDuration > 0 then
		shakeIntensity = 0
		shakeDuration = 0
		shakeElapsed = 0
	end

	-- Subtle sprint roll/stride cadence
	if isSprintingState then
		sprintBobTimer += dt * 11
		local roll = math.sin(sprintBobTimer) * 0.012
		offsetCFrame = offsetCFrame * CFrame.Angles(0, 0, roll)
	else
		sprintBobTimer = 0
	end

	-- Proximity dread micro-tremor curve when danger is close
	if proximityTension > 0.08 then
		local tremorMag = math.pow(proximityTension, 1.5) * 0.22
		local tx = (math.random() * 2 - 1) * tremorMag * 0.03
		local ty = (math.random() * 2 - 1) * tremorMag * 0.03
		local tz = (math.random() * 2 - 1) * tremorMag * 0.04
		offsetCFrame = offsetCFrame * CFrame.Angles(tx, ty, tz)
	end

	if offsetCFrame ~= CFrame.identity then
		camera.CFrame = camera.CFrame * offsetCFrame
	end

	-- Apply heartbeat/breathing FOV pulse when active
	if pulseValue and pulseValue.Value > 0.001 then
		local targetBase = if isSprintingState then SPRINT_FOV else BASE_FOV
		camera.FieldOfView = targetBase + pulseValue.Value
	end
end

local function onHeartbeat(dt: number)
	local effectiveTension = getEffectiveTension()
	if effectiveTension <= 0.05 then
		pulseTimer = 0
		return
	end

	-- Beat interval scales from 1.05s down to 0.42s under high tension
	local beatInterval = 1.05 - effectiveTension * 0.63
	pulseTimer += dt
	if pulseTimer >= beatInterval then
		pulseTimer -= beatInterval
		triggerPulseBeat()
	end
end

function CameraAndAudioFeel.Init()
	if isInitialized then
		return
	end
	isInitialized = true

	local group = Instance.new("SoundGroup")
	group.Name = "CrawlspaceFeelSFX"
	group.Volume = 1
	group.Parent = SoundService
	sfxGroup = group

	local hb = Instance.new("Sound")
	hb.Name = "FeelHeartbeat"
	hb.SoundId = DEFAULT_HEARTBEAT_ID
	hb.Volume = 0
	hb.Looped = false
	hb.SoundGroup = group
	hb.Parent = SoundService
	heartbeatSound = hb

	local br = Instance.new("Sound")
	br.Name = "FeelBreathing"
	br.SoundId = DEFAULT_BREATH_ID
	br.Volume = 0
	br.Looped = false
	br.SoundGroup = group
	br.Parent = SoundService
	breathSound = br

	local pv = Instance.new("NumberValue")
	pv.Name = "CrawlspacePulseValue"
	pv.Value = 0
	pv.Parent = SoundService
	pulseValue = pv

	RunService:BindToRenderStep(RENDER_STEP_NAME, Enum.RenderPriority.Camera.Value + 2, onRenderStep)

	table.insert(connections, RunService.Heartbeat:Connect(onHeartbeat))

	table.insert(connections, Players.PlayerRemoving:Connect(function(leavingPlayer: Player)
		if leavingPlayer == LOCAL_PLAYER then
			CameraAndAudioFeel.Destroy()
		end
	end))
end

function CameraAndAudioFeel.TriggerCameraShake(intensity: number, duration: number)
	if not isInitialized then
		CameraAndAudioFeel.Init()
	end
	if duration <= 0 or intensity <= 0 then
		return
	end

	-- Keep the stronger shake if one is already active
	if shakeElapsed < shakeDuration then
		shakeIntensity = math.max(shakeIntensity, intensity)
		shakeDuration = math.max(shakeDuration - shakeElapsed, duration)
		shakeElapsed = 0
	else
		shakeIntensity = intensity
		shakeDuration = duration
		shakeElapsed = 0
	end
end

function CameraAndAudioFeel.SetSprintFeel(isSprinting: boolean)
	if not isInitialized then
		CameraAndAudioFeel.Init()
	end
	if isSprintingState == isSprinting then
		return
	end
	isSprintingState = isSprinting

	local camera = Workspace.CurrentCamera
	if camera then
		local targetFov = if isSprinting then SPRINT_FOV else BASE_FOV
		trackTween(TweenService:Create(
			camera,
			TweenInfo.new(0.22, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
			{ FieldOfView = targetFov }
		))
	end
end

function CameraAndAudioFeel.SetTensionLevel(level: number)
	tensionLevel = math.clamp(level, 0, 1)
end

function CameraAndAudioFeel.SetProximityDanger(distance: number, maxRange: number?)
	local range = if maxRange and maxRange > 0 then maxRange else DEFAULT_PROXIMITY_RANGE
	local linear = 1 - math.clamp(distance / range, 0, 1)
	-- Quadratic proximity curve for escalating heartbeat and camera tremor
	proximityTension = linear * linear
end

function CameraAndAudioFeel.ClearProximityDanger()
	proximityTension = 0
end

local function playSpatialCue(
	soundId: string,
	worldPos: Vector3,
	volume: number,
	playbackSpeed: number,
	minDist: number,
	maxDist: number
)
	if not isInitialized then
		CameraAndAudioFeel.Init()
	end
	if soundId == "" then
		return
	end

	local terrain = Workspace.Terrain
	local anchor = Instance.new("Attachment")
	anchor.Name = "SpatialSFXAnchor"
	anchor.WorldPosition = worldPos
	anchor.Parent = terrain
	table.insert(spatialAttachments, anchor)

	local sound = Instance.new("Sound")
	sound.Name = "SpatialSFX"
	sound.SoundId = soundId
	sound.Volume = math.clamp(volume, 0, 2)
	sound.PlaybackSpeed = math.clamp(playbackSpeed, 0.5, 2)
	sound.RollOffMode = Enum.RollOffMode.InverseTapered
	sound.RollOffMinDistance = minDist
	sound.RollOffMaxDistance = maxDist
	sound.SoundGroup = sfxGroup
	sound.Parent = anchor

	local cleaned = false
	local function cleanup()
		if cleaned then
			return
		end
		cleaned = true
		local idx = table.find(spatialAttachments, anchor)
		if idx then
			table.remove(spatialAttachments, idx)
		end
		if anchor.Parent then
			anchor:Destroy()
		end
	end

	local endedConn: RBXScriptConnection
	endedConn = sound.Ended:Connect(function()
		endedConn:Disconnect()
		cleanup()
	end)
	table.insert(connections, endedConn)

	-- Safety cleanup in case sound fails to load or never fires Ended
	task.delay(12, cleanup)

	sound:Play()
end

function CameraAndAudioFeel.PlaySpatialSFX(soundId: string, worldPos: Vector3, volume: number?)
	playSpatialCue(soundId, worldPos, volume or 0.75, 1, 8, 75)
end

function CameraAndAudioFeel.PlayVentCreak(worldPos: Vector3, intensity: number?, soundId: string?)
	local level = math.clamp(intensity or 0.65, 0.05, 1)
	local pitch = 0.92 + math.random() * 0.16
	playSpatialCue(soundId or DEFAULT_VENT_CREAK_ID, worldPos, 0.35 + level * 0.55, pitch, 6, 65)
end

function CameraAndAudioFeel.PlayStalkerFootstep(worldPos: Vector3, intensity: number?, soundId: string?)
	local level = math.clamp(intensity or 0.85, 0.05, 1)
	local pitch = 0.84 + math.random() * 0.14
	playSpatialCue(soundId or DEFAULT_STALKER_FOOTSTEP_ID, worldPos, 0.45 + level * 0.75, pitch, 10, 85)
	if level >= 0.5 then
		CameraAndAudioFeel.AddCameraTrauma(level * 0.18, 0.14)
	end
end

function CameraAndAudioFeel.Destroy()
	if not isInitialized then
		return
	end
	isInitialized = false
	isSprintingState = false
	tensionLevel = 0
	shakeIntensity = 0
	shakeDuration = 0
	shakeElapsed = 0

	pcall(function()
		RunService:UnbindFromRenderStep(RENDER_STEP_NAME)
	end)

	for _, tween in ipairs(activeTweens) do
		tween:Cancel()
	end
	table.clear(activeTweens)

	for _, conn in ipairs(connections) do
		conn:Disconnect()
	end
	table.clear(connections)

	for _, anchor in ipairs(spatialAttachments) do
		if anchor.Parent then
			anchor:Destroy()
		end
	end
	table.clear(spatialAttachments)

	if heartbeatSound then
		heartbeatSound:Destroy()
		heartbeatSound = nil
	end
	if breathSound then
		breathSound:Destroy()
		breathSound = nil
	end
	if pulseValue then
		pulseValue:Destroy()
		pulseValue = nil
	end
	if sfxGroup then
		sfxGroup:Destroy()
		sfxGroup = nil
	end
end

return CameraAndAudioFeel

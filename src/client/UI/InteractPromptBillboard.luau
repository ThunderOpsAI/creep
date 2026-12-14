--!strict
--[[
    InteractPromptBillboard.luau
    Reusable BillboardGui telegraph helper for world interactables
    (fuses, wardrobes, seals, lore notes) with TweenService fade-in/out
    and distance culling.
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

export type InteractCategory = "Fuse" | "Wardrobe" | "Seal" | "LoreNote" | "Generic"

export type PromptOptions = {
	Adornee: BasePart | Attachment,
	ActionText: string,
	KeyText: string?,
	Category: InteractCategory?,
	MaxDistance: number?,
	StudsOffset: Vector3?,
	DangerLevel: number?,
}

export type PromptHandle = {
	SetVisible: (self: PromptHandle, visible: boolean) -> (),
	SetEnabled: (self: PromptHandle, enabled: boolean) -> (),
	SetActionText: (self: PromptHandle, text: string) -> (),
	SetKeyText: (self: PromptHandle, keyText: string) -> (),
	SetDangerLevel: (self: PromptHandle, level: number) -> (),
	Destroy: (self: PromptHandle) -> (),
}

type PromptInternal = PromptHandle & {
	_billboard: BillboardGui,
	_container: Frame,
	_stroke: UIStroke,
	_keyBadge: Frame,
	_keyLabel: TextLabel,
	_actionLabel: TextLabel,
	_adornee: BasePart | Attachment,
	_maxDistance: number,
	_baseAccentColor: Color3,
	_dangerLevel: number,
	_enabled: boolean,
	_visible: boolean,
	_destroyed: boolean,
	_tweens: { Tween },
	_connections: { RBXScriptConnection },
}

local InteractPromptBillboard = {}

local LOCAL_PLAYER = Players.LocalPlayer
local DEFAULT_MAX_DISTANCE = 14
local FADE_TIME = 0.16
local DANGER_TELEGRAPH_COLOR = Color3.fromRGB(228, 56, 56)

local CATEGORY_COLORS: { [InteractCategory]: Color3 } = {
	Fuse = Color3.fromRGB(228, 178, 68),
	Wardrobe = Color3.fromRGB(148, 170, 194),
	Seal = Color3.fromRGB(204, 78, 86),
	LoreNote = Color3.fromRGB(228, 214, 182),
	Generic = Color3.fromRGB(212, 208, 198),
}

local activePrompts: { PromptInternal } = {}
local heartbeatConn: RBXScriptConnection? = nil
local playerRemovingConn: RBXScriptConnection? = nil

local function getDefaultKeyText(): string
	if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then
		return "TAP"
	end
	return "E"
end

local function getAdorneeWorldPosition(adornee: BasePart | Attachment): Vector3
	if adornee:IsA("Attachment") then
		return adornee.WorldPosition
	end
	return adornee.Position
end

local function getViewerPosition(): Vector3?
	local character = LOCAL_PLAYER.Character
	if character then
		local root = character:FindFirstChild("HumanoidRootPart")
		if root and root:IsA("BasePart") then
			return root.Position
		end
	end
	local cam = Workspace.CurrentCamera
	if cam then
		return cam.CFrame.Position
	end
	return nil
end

local function cancelPromptTweens(prompt: PromptInternal)
	for _, tween in ipairs(prompt._tweens) do
		tween:Cancel()
	end
	table.clear(prompt._tweens)
end

local function applyFade(prompt: PromptInternal, show: boolean)
	if prompt._destroyed then
		return
	end

	cancelPromptTweens(prompt)

	local targetBgTrans = if show then 0.15 else 1
	local targetBadgeTrans = if show then 0.08 else 1
	local targetTextTrans = if show then 0 else 1
	local targetStrokeTrans = if show then 0.1 else 1

	local info = TweenInfo.new(FADE_TIME, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)

	if show then
		prompt._billboard.Enabled = true
	end

	local tContainer = TweenService:Create(prompt._container, info, {
		BackgroundTransparency = targetBgTrans,
	})
	local tStroke = TweenService:Create(prompt._stroke, info, {
		Transparency = targetStrokeTrans,
	})
	local tBadge = TweenService:Create(prompt._keyBadge, info, {
		BackgroundTransparency = targetBadgeTrans,
	})
	local tKey = TweenService:Create(prompt._keyLabel, info, {
		TextTransparency = targetTextTrans,
	})
	local tAction = TweenService:Create(prompt._actionLabel, info, {
		TextTransparency = targetTextTrans,
	})

	table.insert(prompt._tweens, tContainer)
	table.insert(prompt._tweens, tStroke)
	table.insert(prompt._tweens, tBadge)
	table.insert(prompt._tweens, tKey)
	table.insert(prompt._tweens, tAction)

	if not show then
		local doneConn: RBXScriptConnection
		doneConn = tContainer.Completed:Connect(function(playbackState: Enum.PlaybackState)
			doneConn:Disconnect()
			if playbackState == Enum.PlaybackState.Completed and not prompt._destroyed and not prompt._visible then
				prompt._billboard.Enabled = false
			end
		end)
		table.insert(prompt._connections, doneConn)
	end

	tContainer:Play()
	tStroke:Play()
	tBadge:Play()
	tKey:Play()
	tAction:Play()
end

local function ensureLoopRunning()
	if not playerRemovingConn then
		playerRemovingConn = Players.PlayerRemoving:Connect(function(leavingPlayer: Player)
			if leavingPlayer == LOCAL_PLAYER then
				InteractPromptBillboard.DestroyAll()
			end
		end)
	end

	if heartbeatConn then
		return
	end

	heartbeatConn = RunService.Heartbeat:Connect(function()
		local viewerPos = getViewerPosition()
		if not viewerPos then
			return
		end

		for i = #activePrompts, 1, -1 do
			local prompt = activePrompts[i]
			if prompt._destroyed or not prompt._adornee.Parent then
				prompt:Destroy()
			elseif not prompt._enabled then
				if prompt._visible then
					prompt._visible = false
					applyFade(prompt, false)
				end
			else
				local dist = (getAdorneeWorldPosition(prompt._adornee) - viewerPos).Magnitude
				local shouldShow = dist <= prompt._maxDistance
				if shouldShow ~= prompt._visible then
					prompt._visible = shouldShow
					applyFade(prompt, shouldShow)
				end
				if prompt._visible and prompt._dangerLevel > 0.01 then
					local pulse = 0.5 + 0.5 * math.sin(os.clock() * (4 + prompt._dangerLevel * 8))
					local blend = math.clamp(prompt._dangerLevel * (0.45 + 0.55 * pulse), 0, 1)
					prompt._stroke.Color = prompt._baseAccentColor:Lerp(DANGER_TELEGRAPH_COLOR, blend)
					prompt._stroke.Thickness = 1.6 + 1.8 * prompt._dangerLevel * pulse
				end
			end
		end
	end)
end

local function stopLoopIfEmpty()
	if #activePrompts > 0 then
		return
	end
	if heartbeatConn then
		heartbeatConn:Disconnect()
		heartbeatConn = nil
	end
end

function InteractPromptBillboard.new(options: PromptOptions): PromptHandle
	local category: InteractCategory = options.Category or "Generic"
	local accentColor = CATEGORY_COLORS[category] or CATEGORY_COLORS.Generic
	local maxDistance = options.MaxDistance or DEFAULT_MAX_DISTANCE
	local keyText = options.KeyText or getDefaultKeyText()

	local billboard = Instance.new("BillboardGui")
	billboard.Name = "InteractPrompt_" .. category
	billboard.Adornee = options.Adornee
	billboard.Size = UDim2.fromOffset(190, 44)
	billboard.StudsOffset = options.StudsOffset or Vector3.new(0, 2.2, 0)
	billboard.AlwaysOnTop = true
	billboard.LightInfluence = 0
	billboard.MaxDistance = maxDistance + 6
	billboard.Enabled = false
	billboard.ResetOnSpawn = false
	billboard.Parent = LOCAL_PLAYER:WaitForChild("PlayerGui")

	local container = Instance.new("Frame")
	container.Name = "Container"
	container.Size = UDim2.fromScale(1, 1)
	container.BackgroundColor3 = Color3.fromRGB(16, 15, 20)
	container.BackgroundTransparency = 1
	container.BorderSizePixel = 0
	container.Parent = billboard

	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, 7)
	corner.Parent = container

	local stroke = Instance.new("UIStroke")
	stroke.Color = accentColor
	stroke.Thickness = 1.5
	stroke.Transparency = 1
	stroke.Parent = container

	local pad = Instance.new("UIPadding")
	pad.PaddingLeft = UDim.new(0, 7)
	pad.PaddingRight = UDim.new(0, 8)
	pad.PaddingTop = UDim.new(0, 6)
	pad.PaddingBottom = UDim.new(0, 6)
	pad.Parent = container

	local keyBadge = Instance.new("Frame")
	keyBadge.Name = "KeyBadge"
	keyBadge.Size = UDim2.new(0, 34, 1, 0)
	keyBadge.BackgroundColor3 = accentColor
	keyBadge.BackgroundTransparency = 1
	keyBadge.BorderSizePixel = 0
	keyBadge.Parent = container

	local badgeCorner = Instance.new("UICorner")
	badgeCorner.CornerRadius = UDim.new(0, 5)
	badgeCorner.Parent = keyBadge

	local keyLabel = Instance.new("TextLabel")
	keyLabel.Name = "KeyLabel"
	keyLabel.Size = UDim2.fromScale(1, 1)
	keyLabel.BackgroundTransparency = 1
	keyLabel.Font = Enum.Font.GothamBold
	keyLabel.Text = keyText
	keyLabel.TextColor3 = Color3.fromRGB(18, 16, 20)
	keyLabel.TextTransparency = 1
	keyLabel.TextScaled = true
	keyLabel.Parent = keyBadge

	local keyTextConstraint = Instance.new("UITextSizeConstraint")
	keyTextConstraint.MinTextSize = 11
	keyTextConstraint.MaxTextSize = 15
	keyTextConstraint.Parent = keyLabel

	local actionLabel = Instance.new("TextLabel")
	actionLabel.Name = "ActionLabel"
	actionLabel.Position = UDim2.new(0, 42, 0, 0)
	actionLabel.Size = UDim2.new(1, -42, 1, 0)
	actionLabel.BackgroundTransparency = 1
	actionLabel.Font = Enum.Font.GothamMedium
	actionLabel.Text = options.ActionText
	actionLabel.TextColor3 = Color3.fromRGB(238, 228, 210)
	actionLabel.TextTransparency = 1
	actionLabel.TextScaled = true
	actionLabel.TextXAlignment = Enum.TextXAlignment.Left
	actionLabel.Parent = container

	local actionTextConstraint = Instance.new("UITextSizeConstraint")
	actionTextConstraint.MinTextSize = 12
	actionTextConstraint.MaxTextSize = 15
	actionTextConstraint.Parent = actionLabel

	local prompt: PromptInternal = {
		_billboard = billboard,
		_container = container,
		_stroke = stroke,
		_keyBadge = keyBadge,
		_keyLabel = keyLabel,
		_actionLabel = actionLabel,
		_adornee = options.Adornee,
		_maxDistance = maxDistance,
		_baseAccentColor = accentColor,
		_dangerLevel = math.clamp(options.DangerLevel or 0, 0, 1),
		_enabled = true,
		_visible = false,
		_destroyed = false,
		_tweens = {},
		_connections = {},

		SetVisible = function(self: PromptHandle, visible: boolean)
			local internal = self :: PromptInternal
			if internal._destroyed then
				return
			end
			if internal._visible == visible then
				return
			end
			internal._visible = visible
			applyFade(internal, visible)
		end,

		SetEnabled = function(self: PromptHandle, enabled: boolean)
			local internal = self :: PromptInternal
			if internal._destroyed then
				return
			end
			internal._enabled = enabled
			if not enabled and internal._visible then
				internal._visible = false
				applyFade(internal, false)
			end
		end,

		SetActionText = function(self: PromptHandle, text: string)
			local internal = self :: PromptInternal
			if not internal._destroyed then
				internal._actionLabel.Text = text
			end
		end,

		SetKeyText = function(self: PromptHandle, newKeyText: string)
			local internal = self :: PromptInternal
			if not internal._destroyed then
				internal._keyLabel.Text = newKeyText
			end
		end,

		SetDangerLevel = function(self: PromptHandle, level: number)
			local internal = self :: PromptInternal
			if internal._destroyed then
				return
			end
			internal._dangerLevel = math.clamp(level, 0, 1)
			if internal._dangerLevel <= 0.01 then
				internal._stroke.Color = internal._baseAccentColor
				internal._stroke.Thickness = 1.6
			end
		end,

		Destroy = function(self: PromptHandle)
			local internal = self :: PromptInternal
			if internal._destroyed then
				return
			end
			internal._destroyed = true

			cancelPromptTweens(internal)

			for _, conn in ipairs(internal._connections) do
				conn:Disconnect()
			end
			table.clear(internal._connections)

			local idx = table.find(activePrompts, internal)
			if idx then
				table.remove(activePrompts, idx)
			end

			internal._billboard:Destroy()
			stopLoopIfEmpty()
		end,
	}

	table.insert(prompt._connections, options.Adornee.Destroying:Connect(function()
		prompt:Destroy()
	end))

	table.insert(activePrompts, prompt)
	ensureLoopRunning()

	return prompt
end

function InteractPromptBillboard.DestroyAll()
	for i = #activePrompts, 1, -1 do
		activePrompts[i]:Destroy()
	end
	table.clear(activePrompts)

	if heartbeatConn then
		heartbeatConn:Disconnect()
		heartbeatConn = nil
	end
	if playerRemovingConn then
		playerRemovingConn:Disconnect()
		playerRemovingConn = nil
	end
end

return InteractPromptBillboard

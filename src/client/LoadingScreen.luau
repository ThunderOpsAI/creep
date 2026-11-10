--!strict
--[[
	LoadingScreen.luau
	1970s VHS Found-Footage / Occult Case File Pre-Game Loading Sequence
	Displays analog tracking lines, timestamp (OCT 14, 1974), rotating survival tips,
	and initializes audio context before revealing the Safe House / Main Menu.
]]

local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local ContentProvider = game:GetService("ContentProvider")

local LoadingScreen = {}
LoadingScreen.__index = LoadingScreen

local SURVIVAL_TIPS = {
	"The Stalker has acute hearing: sprinting footsteps and broken glass alert it from across the estate.",
	"Turn off your flashlight before entering a wardrobe, or the Stalker will spot the beam through the slats.",
	"Crouch [C / Ctrl] to move silently over shattered china and underneath hanging meat chains.",
	"Activate running sinks or CRT televisions to generate sound decoys and lure the Stalker away.",
	"Aim your flashlight directly into the Stalker's eyes to trigger an emergency stun recoil.",
	"In Solo Mode, the Lone Survivor Adrenaline perk will automatically save you from one lethal strike."
}

function LoadingScreen.Mount(): ScreenGui
	local player = Players.LocalPlayer
	local playerGui = player:WaitForChild("PlayerGui")

	local screenGui = Instance.new("ScreenGui")
	screenGui.Name = "VHSLoadingScreen"
	screenGui.ResetOnSpawn = false
	screenGui.DisplayOrder = 100
	screenGui.IgnoreGuiInset = true

	-- Dark Vignette Background
	local bg = Instance.new("Frame")
	bg.Name = "Background"
	bg.Size = UDim2.fromScale(1, 1)
	bg.BackgroundColor3 = Color3.fromRGB(5, 5, 7)
	bg.Parent = screenGui

	-- Top Header VHS Status
	local vhsHeader = Instance.new("Frame")
	vhsHeader.Size = UDim2.new(1, -40, 0, 40)
	vhsHeader.Position = UDim2.fromOffset(20, 20)
	vhsHeader.BackgroundTransparency = 1
	vhsHeader.Parent = bg

	local recLabel = Instance.new("TextLabel")
	recLabel.Text = "REC [●]  SP 0:00:24 | OCT 14, 1974 - 11:42 PM"
	recLabel.Font = Enum.Font.Code
	recLabel.TextSize = 14
	recLabel.TextColor3 = Color3.fromRGB(220, 50, 50)
	recLabel.TextXAlignment = Enum.TextXAlignment.Left
	recLabel.BackgroundTransparency = 1
	recLabel.Size = UDim2.fromScale(0.6, 1)
	recLabel.Parent = vhsHeader

	local countyLabel = Instance.new("TextLabel")
	countyLabel.Text = "HARLAN COUNTY EVIDENCE TAPE #074"
	countyLabel.Font = Enum.Font.Code
	countyLabel.TextSize = 13
	countyLabel.TextColor3 = Color3.fromRGB(120, 200, 140)
	countyLabel.TextXAlignment = Enum.TextXAlignment.Right
	countyLabel.BackgroundTransparency = 1
	countyLabel.Size = UDim2.fromScale(0.4, 1)
	countyLabel.Position = UDim2.fromScale(0.6, 0)
	countyLabel.Parent = vhsHeader

	-- Center Container
	local centerFrame = Instance.new("Frame")
	centerFrame.Size = UDim2.new(0, 560, 0, 320)
	centerFrame.AnchorPoint = Vector2.new(0.5, 0.5)
	centerFrame.Position = UDim2.fromScale(0.5, 0.5)
	centerFrame.BackgroundTransparency = 1
	centerFrame.Parent = bg

	local title = Instance.new("TextLabel")
	title.Text = "C R A W L S P A C E"
	title.Font = Enum.Font.Fondamento
	title.TextSize = 48
	title.TextColor3 = Color3.fromRGB(240, 230, 215)
	title.BackgroundTransparency = 1
	title.Size = UDim2.new(1, 0, 0, 60)
	title.Parent = centerFrame

	local statusLabel = Instance.new("TextLabel")
	statusLabel.Name = "StatusLabel"
	statusLabel.Text = "> INITIALIZING ARCHITECTURAL GEOMETRY..."
	statusLabel.Font = Enum.Font.Code
	statusLabel.TextSize = 14
	statusLabel.TextColor3 = Color3.fromRGB(110, 215, 140)
	statusLabel.BackgroundTransparency = 1
	statusLabel.Size = UDim2.new(1, 0, 0, 25)
	statusLabel.Position = UDim2.fromOffset(0, 70)
	statusLabel.Parent = centerFrame

	-- Progress Bar Frame
	local barBg = Instance.new("Frame")
	barBg.Size = UDim2.new(1, 0, 0, 14)
	barBg.Position = UDim2.fromOffset(0, 105)
	barBg.BackgroundColor3 = Color3.fromRGB(18, 18, 24)
	barBg.BorderSizePixel = 1
	barBg.BorderColor3 = Color3.fromRGB(50, 50, 60)
	barBg.Parent = centerFrame

	local barFill = Instance.new("Frame")
	barFill.Name = "Fill"
	barFill.Size = UDim2.fromScale(0, 1)
	barFill.BackgroundColor3 = Color3.fromRGB(200, 120, 40)
	barFill.BorderSizePixel = 0
	barFill.Parent = barBg

	-- Survival Tips Box
	local tipBox = Instance.new("Frame")
	tipBox.Size = UDim2.new(1, 0, 0, 80)
	tipBox.Position = UDim2.fromOffset(0, 135)
	tipBox.BackgroundColor3 = Color3.fromRGB(12, 12, 16)
	tipBox.BorderSizePixel = 1
	tipBox.BorderColor3 = Color3.fromRGB(40, 40, 45)
	tipBox.Parent = centerFrame

	local tipHeader = Instance.new("TextLabel")
	tipHeader.Text = "SURVIVAL DIRECTIVE:"
	tipHeader.Font = Enum.Font.Code
	tipHeader.TextSize = 11
	tipHeader.TextColor3 = Color3.fromRGB(220, 160, 50)
	tipHeader.BackgroundTransparency = 1
	tipHeader.Size = UDim2.new(1, -20, 0, 20)
	tipHeader.Position = UDim2.fromOffset(10, 6)
	tipHeader.TextXAlignment = Enum.TextXAlignment.Left
	tipHeader.Parent = tipBox

	local tipText = Instance.new("TextLabel")
	tipText.Name = "TipContent"
	tipText.Text = SURVIVAL_TIPS[1]
	tipText.Font = Enum.Font.SourceSansItalic
	tipText.TextSize = 14
	tipText.TextColor3 = Color3.fromRGB(200, 195, 190)
	tipText.BackgroundTransparency = 1
	tipText.TextWrapped = true
	tipText.Size = UDim2.new(1, -20, 0, 45)
	tipText.Position = UDim2.fromOffset(10, 28)
	tipText.TextXAlignment = Enum.TextXAlignment.Left
	tipText.Parent = tipBox

	-- Unlock Tape Button
	local playBtn = Instance.new("TextButton")
	playBtn.Name = "PlayButton"
	playBtn.Size = UDim2.new(0, 320, 0, 48)
	playBtn.Position = UDim2.new(0.5, -160, 0, 240)
	playBtn.BackgroundColor3 = Color3.fromRGB(20, 45, 30)
	playBtn.BorderSizePixel = 1
	playBtn.BorderColor3 = Color3.fromRGB(80, 180, 110)
	playBtn.Font = Enum.Font.Code
	playBtn.TextSize = 14
	playBtn.TextColor3 = Color3.fromRGB(180, 255, 200)
	playBtn.Text = "[ INITIALIZE TAPE & AUDIO ]"
	playBtn.Visible = false
	playBtn.Parent = centerFrame

	screenGui.Parent = playerGui

	-- Simulation thread
	task.spawn(function()
		local steps = {
			{ label = "> LOADING ARCHITECTURAL MESHES...", target = 0.35 },
			{ label = "> CALIBRATING 3D ACOUSTIC MATRIX...", target = 0.65 },
			{ label = "> UNSEALING HARLAN SUBTERRANEAN CRYPT...", target = 0.90 },
			{ label = "> STALKER PATROLS SYNCHRONIZED.", target = 1.0 },
		}

		for _, step in ipairs(steps) do
			statusLabel.Text = step.label
			local tween = TweenService:Create(barFill, TweenInfo.new(0.8, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
				Size = UDim2.fromScale(step.target, 1)
			})
			tween:Play()
			task.wait(0.85)
		end

		playBtn.Visible = true
		statusLabel.Text = "> READY FOR OPERATOR DEPLOYMENT."
	end)

	-- Rotate survival tips
	task.spawn(function()
		local tipIdx = 1
		while screenGui.Parent ~= nil do
			task.wait(4.0)
			tipIdx = (tipIdx % #SURVIVAL_TIPS) + 1
			tipText.Text = SURVIVAL_TIPS[tipIdx]
		end
	end)

	playBtn.MouseButton1Click:Connect(function()
		local fade = TweenService:Create(bg, TweenInfo.new(0.6, Enum.EasingStyle.Sine), {
			BackgroundTransparency = 1
		})
		fade:Play()
		fade.Completed:Connect(function()
			screenGui:Destroy()
		end)
	end)

	return screenGui
end

return LoadingScreen

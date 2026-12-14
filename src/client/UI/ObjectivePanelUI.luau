--!strict
--[[
    ObjectivePanelUI.luau
    Responsive Mobile + Desktop Objective & Vitals Panel for CRAWLSPACE.
    Anchored to the top-right corner so the center gameplay viewport is never blocked.
]]

local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")

export type ObjectiveItem = {
	Id: string,
	Text: string,
	Completed: boolean?,
	ProgressText: string?,
}

local ObjectivePanelUI = {}

local LOCAL_PLAYER = Players.LocalPlayer

local COLORS = {
	Background = Color3.fromRGB(16, 15, 19),
	Header = Color3.fromRGB(26, 23, 28),
	Border = Color3.fromRGB(96, 80, 58),
	TextPrimary = Color3.fromRGB(232, 221, 200),
	TextMuted = Color3.fromRGB(154, 145, 132),
	TextDone = Color3.fromRGB(122, 168, 126),
	Track = Color3.fromRGB(32, 30, 36),
	Stamina = Color3.fromRGB(172, 198, 224),
	Sanity = Color3.fromRGB(178, 86, 98),
	Battery = Color3.fromRGB(224, 178, 72),
	LowAlert = Color3.fromRGB(218, 64, 64),
}

local screenGui: ScreenGui? = nil
local panelFrame: Frame? = nil
local bodyFrame: Frame? = nil
local toggleButton: TextButton? = nil
local objectivesScroll: ScrollingFrame? = nil
local emptyLabel: TextLabel? = nil

local staminaFill: Frame? = nil
local sanityFill: Frame? = nil
local batteryFill: Frame? = nil

local toastFrame: Frame? = nil
local toastLabel: TextLabel? = nil
local toastGeneration = 0

local isCollapsed = false
local connections: { RBXScriptConnection } = {}
local activeTweens: { Tween } = {}
local objectiveRows: { Frame } = {}

local EXPANDED_MAX_SIZE = Vector2.new(330, 320)
local EXPANDED_MIN_SIZE = Vector2.new(210, 165)
local COLLAPSED_HEIGHT = 40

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

local function createCorner(parent: Instance, radiusPx: number)
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, radiusPx)
	corner.Parent = parent
end

local function createStroke(parent: Instance, color: Color3, thickness: number)
	local stroke = Instance.new("UIStroke")
	stroke.Color = color
	stroke.Thickness = thickness
	stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	stroke.Parent = parent
end

local function createTextConstraint(parent: Instance, minSize: number, maxSize: number)
	local constraint = Instance.new("UITextSizeConstraint")
	constraint.MinTextSize = minSize
	constraint.MaxTextSize = maxSize
	constraint.Parent = parent
end

local function createVitalRow(parent: Instance, name: string, labelText: string, barColor: Color3, layoutOrder: number): Frame
	local row = Instance.new("Frame")
	row.Name = name .. "Row"
	row.Size = UDim2.new(1, 0, 0, 22)
	row.BackgroundTransparency = 1
	row.LayoutOrder = layoutOrder
	row.Parent = parent

	local label = Instance.new("TextLabel")
	label.Name = "Label"
	label.Size = UDim2.new(0.34, 0, 1, 0)
	label.BackgroundTransparency = 1
	label.Font = Enum.Font.GothamMedium
	label.Text = labelText
	label.TextColor3 = COLORS.TextMuted
	label.TextScaled = true
	label.TextXAlignment = Enum.TextXAlignment.Left
	label.Parent = row
	createTextConstraint(label, 11, 13)

	local track = Instance.new("Frame")
	track.Name = "Track"
	track.AnchorPoint = Vector2.new(1, 0.5)
	track.Position = UDim2.new(1, 0, 0.5, 0)
	track.Size = UDim2.new(0.64, 0, 0, 9)
	track.BackgroundColor3 = COLORS.Track
	track.BorderSizePixel = 0
	track.Parent = row
	createCorner(track, 4)

	local fill = Instance.new("Frame")
	fill.Name = "Fill"
	fill.Size = UDim2.new(1, 0, 1, 0)
	fill.BackgroundColor3 = barColor
	fill.BorderSizePixel = 0
	fill.Parent = track
	createCorner(fill, 4)

	return fill
end

local function clearObjectiveRows()
	for _, row in ipairs(objectiveRows) do
		row:Destroy()
	end
	table.clear(objectiveRows)
end

local function applyCollapsedState(animate: boolean)
	local panel = panelFrame
	local body = bodyFrame
	local btn = toggleButton
	if not panel or not body or not btn then
		return
	end

	btn.Text = if isCollapsed then "+" else "-"
	body.Visible = not isCollapsed

	local sizeConstraint = panel:FindFirstChildOfClass("UISizeConstraint")
	local aspectConstraint = panel:FindFirstChildOfClass("UIAspectRatioConstraint")

	if isCollapsed then
		if aspectConstraint then
			aspectConstraint.Parent = nil
			aspectConstraint:Destroy()
		end
		if sizeConstraint then
			sizeConstraint.MinSize = Vector2.new(EXPANDED_MIN_SIZE.X, COLLAPSED_HEIGHT)
			sizeConstraint.MaxSize = Vector2.new(EXPANDED_MAX_SIZE.X, COLLAPSED_HEIGHT)
		end
		local targetSize = UDim2.new(0.28, 0, 0, COLLAPSED_HEIGHT)
		if animate then
			trackTween(TweenService:Create(panel, TweenInfo.new(0.18, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
				Size = targetSize,
			}))
		else
			panel.Size = targetSize
		end
	else
		if sizeConstraint then
			sizeConstraint.MinSize = EXPANDED_MIN_SIZE
			sizeConstraint.MaxSize = EXPANDED_MAX_SIZE
		end
		if not panel:FindFirstChildOfClass("UIAspectRatioConstraint") then
			local aspect = Instance.new("UIAspectRatioConstraint")
			aspect.AspectRatio = 1.08
			aspect.DominantAxis = Enum.DominantAxis.Width
			aspect.Parent = panel
		end
		local targetSize = UDim2.fromScale(0.28, 0.36)
		if animate then
			trackTween(TweenService:Create(panel, TweenInfo.new(0.2, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
				Size = targetSize,
			}))
		else
			panel.Size = targetSize
		end
	end
end

function ObjectivePanelUI.SetCollapsed(collapsed: boolean)
	if isCollapsed == collapsed then
		return
	end
	isCollapsed = collapsed
	applyCollapsedState(true)
end

function ObjectivePanelUI.ToggleCollapsed()
	ObjectivePanelUI.SetCollapsed(not isCollapsed)
end

function ObjectivePanelUI.UpdateVitals(staminaRatio: number, sanityRatio: number, batteryRatio: number)
	local sRatio = math.clamp(staminaRatio, 0, 1)
	local sanRatio = math.clamp(sanityRatio, 0, 1)
	local bRatio = math.clamp(batteryRatio, 0, 1)

	local tweenInfo = TweenInfo.new(0.14, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)

	if staminaFill then
		local color = if sRatio <= 0.2 then COLORS.LowAlert else COLORS.Stamina
		trackTween(TweenService:Create(staminaFill, tweenInfo, {
			Size = UDim2.new(sRatio, 0, 1, 0),
			BackgroundColor3 = color,
		}))
	end

	if sanityFill then
		local color = if sanRatio <= 0.3 then COLORS.LowAlert else COLORS.Sanity
		trackTween(TweenService:Create(sanityFill, tweenInfo, {
			Size = UDim2.new(sanRatio, 0, 1, 0),
			BackgroundColor3 = color,
		}))
	end

	if batteryFill then
		local color = if bRatio <= 0.2 then COLORS.LowAlert else COLORS.Battery
		trackTween(TweenService:Create(batteryFill, tweenInfo, {
			Size = UDim2.new(bRatio, 0, 1, 0),
			BackgroundColor3 = color,
		}))
	end
end

function ObjectivePanelUI.SetObjectives(objectives: { ObjectiveItem })
	local scroll = objectivesScroll
	if not scroll then
		return
	end

	clearObjectiveRows()

	if emptyLabel then
		emptyLabel.Visible = (#objectives == 0)
	end

	for index, item in ipairs(objectives) do
		local row = Instance.new("Frame")
		row.Name = "Objective_" .. item.Id
		row.Size = UDim2.new(1, -4, 0, 28)
		row.AutomaticSize = Enum.AutomaticSize.Y
		row.BackgroundColor3 = Color3.fromRGB(24, 22, 27)
		row.BackgroundTransparency = 0.25
		row.BorderSizePixel = 0
		row.LayoutOrder = index
		row.Parent = scroll
		createCorner(row, 4)

		local pad = Instance.new("UIPadding")
		pad.PaddingLeft = UDim.new(0, 6)
		pad.PaddingRight = UDim.new(0, 6)
		pad.PaddingTop = UDim.new(0, 4)
		pad.PaddingBottom = UDim.new(0, 4)
		pad.Parent = row

		local prefix = if item.Completed then "[DONE] " else "- "
		local suffix = if item.ProgressText and item.ProgressText ~= "" then (" (" .. item.ProgressText .. ")") else ""

		local label = Instance.new("TextLabel")
		label.Name = "Text"
		label.Size = UDim2.new(1, 0, 0, 20)
		label.AutomaticSize = Enum.AutomaticSize.Y
		label.BackgroundTransparency = 1
		label.Font = Enum.Font.Gotham
		label.Text = prefix .. item.Text .. suffix
		label.TextColor3 = if item.Completed then COLORS.TextDone else COLORS.TextPrimary
		label.TextWrapped = true
		label.TextScaled = true
		label.TextXAlignment = Enum.TextXAlignment.Left
		label.TextYAlignment = Enum.TextYAlignment.Center
		label.Parent = row
		createTextConstraint(label, 12, 15)

		table.insert(objectiveRows, row)
	end
end

function ObjectivePanelUI.Init(parentGui: Instance?)
	if screenGui then
		ObjectivePanelUI.Destroy()
	end

	local targetParent = parentGui or LOCAL_PLAYER:WaitForChild("PlayerGui")

	local gui = Instance.new("ScreenGui")
	gui.Name = "ObjectivePanelUI"
	gui.ResetOnSpawn = false
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	gui.Parent = targetParent
	screenGui = gui

	local panel = Instance.new("Frame")
	panel.Name = "Panel"
	panel.AnchorPoint = Vector2.new(1, 0)
	panel.Position = UDim2.new(1, -12, 0, 12)
	panel.Size = UDim2.fromScale(0.28, 0.36)
	panel.BackgroundColor3 = COLORS.Background
	panel.BackgroundTransparency = 0.14
	panel.BorderSizePixel = 0
	panel.ClipsDescendants = true
	panel.Parent = gui
	createCorner(panel, 8)
	createStroke(panel, COLORS.Border, 1.5)
	panelFrame = panel

	local sizeConstraint = Instance.new("UISizeConstraint")
	sizeConstraint.MinSize = EXPANDED_MIN_SIZE
	sizeConstraint.MaxSize = EXPANDED_MAX_SIZE
	sizeConstraint.Parent = panel

	local aspectConstraint = Instance.new("UIAspectRatioConstraint")
	aspectConstraint.AspectRatio = 1.08
	aspectConstraint.DominantAxis = Enum.DominantAxis.Width
	aspectConstraint.Parent = panel

	-- Header Bar
	local header = Instance.new("Frame")
	header.Name = "Header"
	header.Size = UDim2.new(1, 0, 0, COLLAPSED_HEIGHT)
	header.BackgroundColor3 = COLORS.Header
	header.BorderSizePixel = 0
	header.Parent = panel
	createCorner(header, 8)

	local title = Instance.new("TextLabel")
	title.Name = "Title"
	title.Position = UDim2.new(0, 10, 0, 0)
	title.Size = UDim2.new(1, -54, 1, 0)
	title.BackgroundTransparency = 1
	title.Font = Enum.Font.GothamBold
	title.Text = "OBJECTIVES"
	title.TextColor3 = COLORS.TextPrimary
	title.TextScaled = true
	title.TextXAlignment = Enum.TextXAlignment.Left
	title.Parent = header
	createTextConstraint(title, 12, 16)

	local btn = Instance.new("TextButton")
	btn.Name = "CollapseButton"
	btn.AnchorPoint = Vector2.new(1, 0.5)
	btn.Position = UDim2.new(1, -6, 0.5, 0)
	btn.Size = UDim2.new(0, 32, 0, 30)
	btn.BackgroundColor3 = Color3.fromRGB(40, 36, 44)
	btn.BorderSizePixel = 0
	btn.Font = Enum.Font.GothamBold
	btn.Text = "-"
	btn.TextColor3 = COLORS.TextPrimary
	btn.TextScaled = true
	btn.AutoButtonColor = true
	btn.Parent = header
	createCorner(btn, 6)
	createStroke(btn, COLORS.Border, 1)
	createTextConstraint(btn, 14, 18)
	toggleButton = btn

	-- Body Container
	local body = Instance.new("Frame")
	body.Name = "Body"
	body.Position = UDim2.new(0, 0, 0, COLLAPSED_HEIGHT)
	body.Size = UDim2.new(1, 0, 1, -COLLAPSED_HEIGHT)
	body.BackgroundTransparency = 1
	body.Parent = panel
	bodyFrame = body

	local bodyPad = Instance.new("UIPadding")
	bodyPad.PaddingLeft = UDim.new(0, 10)
	bodyPad.PaddingRight = UDim.new(0, 10)
	bodyPad.PaddingTop = UDim.new(0, 6)
	bodyPad.PaddingBottom = UDim.new(0, 8)
	bodyPad.Parent = body

	-- Vitals Container
	local vitalsFrame = Instance.new("Frame")
	vitalsFrame.Name = "Vitals"
	vitalsFrame.Size = UDim2.new(1, 0, 0, 72)
	vitalsFrame.BackgroundTransparency = 1
	vitalsFrame.Parent = body

	local vitalsLayout = Instance.new("UIListLayout")
	vitalsLayout.SortOrder = Enum.SortOrder.LayoutOrder
	vitalsLayout.Padding = UDim.new(0, 3)
	vitalsLayout.Parent = vitalsFrame

	staminaFill = createVitalRow(vitalsFrame, "Stamina", "STAMINA", COLORS.Stamina, 1)
	sanityFill = createVitalRow(vitalsFrame, "Sanity", "SANITY", COLORS.Sanity, 2)
	batteryFill = createVitalRow(vitalsFrame, "Battery", "BATTERY", COLORS.Battery, 3)

	-- Objectives ScrollingFrame
	local scroll = Instance.new("ScrollingFrame")
	scroll.Name = "ObjectivesScroll"
	scroll.Position = UDim2.new(0, 0, 0, 78)
	scroll.Size = UDim2.new(1, 0, 1, -78)
	scroll.BackgroundTransparency = 1
	scroll.BorderSizePixel = 0
	scroll.ScrollBarThickness = 4
	scroll.ScrollBarImageColor3 = COLORS.Border
	scroll.AutomaticCanvasSize = Enum.AutomaticSize.Y
	scroll.CanvasSize = UDim2.fromOffset(0, 0)
	scroll.ScrollingDirection = Enum.ScrollingDirection.Y
	scroll.Parent = body
	objectivesScroll = scroll

	local scrollLayout = Instance.new("UIListLayout")
	scrollLayout.SortOrder = Enum.SortOrder.LayoutOrder
	scrollLayout.Padding = UDim.new(0, 5)
	scrollLayout.Parent = scroll

	local empty = Instance.new("TextLabel")
	empty.Name = "EmptyLabel"
	empty.Size = UDim2.new(1, 0, 0, 24)
	empty.BackgroundTransparency = 1
	empty.Font = Enum.Font.GothamItalic
	empty.Text = "Explore the hollow..."
	empty.TextColor3 = COLORS.TextMuted
	empty.TextScaled = true
	empty.TextXAlignment = Enum.TextXAlignment.Left
	empty.Parent = scroll
	createTextConstraint(empty, 11, 14)
	emptyLabel = empty

	table.insert(connections, btn.Activated:Connect(function()
		ObjectivePanelUI.ToggleCollapsed()
	end))

	table.insert(connections, Players.PlayerRemoving:Connect(function(leavingPlayer: Player)
		if leavingPlayer == LOCAL_PLAYER then
			ObjectivePanelUI.Destroy()
		end
	end))

	-- Compact mobile-safe completion toast anchored to top-center (never blocks center viewport)
	local toast = Instance.new("Frame")
	toast.Name = "CompletionToast"
	toast.AnchorPoint = Vector2.new(0.5, 0)
	toast.Position = UDim2.new(0.5, 0, 0, 12)
	toast.Size = UDim2.new(0.42, 0, 0, 36)
	toast.BackgroundColor3 = COLORS.Header
	toast.BackgroundTransparency = 0.08
	toast.BorderSizePixel = 0
	toast.Visible = false
	toast.ZIndex = 10
	toast.Parent = gui
	createCorner(toast, 8)
	createStroke(toast, COLORS.TextDone, 1.5)

	local toastSizeConstraint = Instance.new("UISizeConstraint")
	toastSizeConstraint.MinSize = Vector2.new(180, 32)
	toastSizeConstraint.MaxSize = Vector2.new(300, 42)
	toastSizeConstraint.Parent = toast

	local toastPad = Instance.new("UIPadding")
	toastPad.PaddingLeft = UDim.new(0, 10)
	toastPad.PaddingRight = UDim.new(0, 10)
	toastPad.Parent = toast

	local tLabel = Instance.new("TextLabel")
	tLabel.Name = "ToastLabel"
	tLabel.Size = UDim2.new(1, 0, 1, 0)
	tLabel.BackgroundTransparency = 1
	tLabel.Font = Enum.Font.GothamBold
	tLabel.Text = ""
	tLabel.TextColor3 = COLORS.TextDone
	tLabel.TextScaled = true
	tLabel.TextXAlignment = Enum.TextXAlignment.Center
	tLabel.TextTruncate = Enum.TextTruncate.AtEnd
	tLabel.ZIndex = 11
	tLabel.Parent = toast
	createTextConstraint(tLabel, 11, 14)

	toastFrame = toast
	toastLabel = tLabel
end

function ObjectivePanelUI.ShowCompletionToast(objectiveText: string, durationSeconds: number?)
	if not screenGui then
		ObjectivePanelUI.Init()
	end
	local toast = toastFrame
	local label = toastLabel
	if not toast or not label then
		return
	end

	toastGeneration += 1
	local myGen = toastGeneration

	label.Text = "COMPLETED: " .. objectiveText
	toast.Position = UDim2.new(0.5, 0, 0, -44)
	toast.Visible = true
	trackTween(TweenService:Create(
		toast,
		TweenInfo.new(0.22, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
		{ Position = UDim2.new(0.5, 0, 0, 12) }
	))

	local holdTime = math.clamp(durationSeconds or 2.8, 0.8, 10)
	task.delay(holdTime, function()
		if toastGeneration ~= myGen or not toastFrame or not toastFrame.Parent then
			return
		end
		local hideTween = TweenService:Create(
			toastFrame,
			TweenInfo.new(0.2, Enum.EasingStyle.Quad, Enum.EasingDirection.In),
			{ Position = UDim2.new(0.5, 0, 0, -44) }
		)
		local hideConn: RBXScriptConnection
		hideConn = hideTween.Completed:Connect(function()
			hideConn:Disconnect()
			if toastGeneration == myGen and toastFrame then
				toastFrame.Visible = false
			end
		end)
		table.insert(connections, hideConn)
		trackTween(hideTween)
	end)
end

function ObjectivePanelUI.Destroy()
	for _, tween in ipairs(activeTweens) do
		tween:Cancel()
	end
	table.clear(activeTweens)

	for _, conn in ipairs(connections) do
		conn:Disconnect()
	end
	table.clear(connections)

	clearObjectiveRows()

	if screenGui then
		screenGui:Destroy()
		screenGui = nil
	end

	panelFrame = nil
	bodyFrame = nil
	toggleButton = nil
	objectivesScroll = nil
	emptyLabel = nil
	staminaFill = nil
	sanityFill = nil
	batteryFill = nil
	toastFrame = nil
	toastLabel = nil
	toastGeneration += 1
	isCollapsed = false
end

return ObjectivePanelUI

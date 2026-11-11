--!strict
--[[
    HorrorHUD.luau
    Phase 4: Procedural Gritty Western-Horror HUD & UI
    Architecture: Rojo Client Module (StarterPlayerScripts.Client.HorrorHUD)

    Components:
    - Reticle with contextual interaction prompt ("E - Open Door", "E - Hide in Wardrobe", "E - Collect Fuse")
    - Perimeter clusters: Flashlight battery meter, sprint stamina gauge, sanity pulse
    - Weathered Lore Note modal overlay with handwriting typography
    - Solo Challenge HUD tracker (Iron Lungs, Blackout, Ghost)
    - End-of-Act Summary Screen with survival scoring and titles
]]

local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)

local HorrorHUD = {}

local player = Players.LocalPlayer
local screenGui: ScreenGui?

local staminaBar: Frame?
local batteryBar: Frame?
local oxygenBar: Frame?
local vuNeedle: Frame?
local crawlspaceBanner: TextLabel?
local keysLabel: TextLabel?
local rageLabel: TextLabel?
local promptLabel: TextLabel?
local noteFrame: Frame?
local noteTextLabel: TextLabel?
local challengeFrame: Frame?

function HorrorHUD.Init()
    local gui = Instance.new("ScreenGui")
    gui.Name = "HorrorHUD"
    gui.ResetOnSpawn = false
    gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
    gui.Parent = player:WaitForChild("PlayerGui")
    screenGui = gui

    -- Center Reticle Dot
    local reticle = Instance.new("Frame")
    reticle.Name = "Reticle"
    reticle.Size = UDim2.new(0, 4, 0, 4)
    reticle.Position = UDim2.new(0.5, -2, 0.5, -2)
    reticle.BackgroundColor3 = Color3.fromRGB(240, 240, 240)
    reticle.BackgroundTransparency = 0.4
    reticle.BorderSizePixel = 0
    reticle.Parent = gui

    -- Contextual Interaction Prompt Label
    local prompt = Instance.new("TextLabel")
    prompt.Name = "PromptLabel"
    prompt.Size = UDim2.new(0, 320, 0, 30)
    prompt.Position = UDim2.new(0.5, -160, 0.5, 18)
    prompt.BackgroundTransparency = 1
    prompt.TextColor3 = Color3.fromRGB(235, 220, 190)
    prompt.Font = Enum.Font.GothamMedium
    prompt.TextSize = 13
    prompt.Text = ""
    prompt.Parent = gui
    promptLabel = prompt

    -- Battery Indicator Cluster (Bottom Left)
    local batContainer = Instance.new("Frame")
    batContainer.Name = "BatteryCluster"
    batContainer.Size = UDim2.new(0, 160, 0, 12)
    batContainer.Position = UDim2.new(0, 30, 1, -40)
    batContainer.BackgroundColor3 = Color3.fromRGB(25, 25, 30)
    batContainer.BorderSizePixel = 1
    batContainer.BorderColor3 = Color3.fromRGB(60, 55, 50)
    batContainer.Parent = gui

    local batFill = Instance.new("Frame")
    batFill.Name = "Fill"
    batFill.Size = UDim2.new(1, 0, 1, 0)
    batFill.BackgroundColor3 = Color3.fromRGB(220, 175, 60)
    batFill.BorderSizePixel = 0
    batFill.Parent = batContainer
    batteryBar = batFill

    -- Stamina Indicator Cluster (Bottom Right)
    local stamContainer = Instance.new("Frame")
    stamContainer.Name = "StaminaCluster"
    stamContainer.Size = UDim2.new(0, 160, 0, 12)
    stamContainer.Position = UDim2.new(1, -190, 1, -40)
    stamContainer.BackgroundColor3 = Color3.fromRGB(25, 25, 30)
    stamContainer.BorderSizePixel = 1
    stamContainer.BorderColor3 = Color3.fromRGB(60, 55, 50)
    stamContainer.Parent = gui

    local stamFill = Instance.new("Frame")
    stamFill.Name = "Fill"
    stamFill.Size = UDim2.new(1, 0, 1, 0)
    stamFill.BackgroundColor3 = Color3.fromRGB(180, 200, 220)
    stamFill.BorderSizePixel = 0
    stamFill.Parent = stamContainer
    staminaBar = stamFill

    -- Breath-holding Oxygen Bar (#31)
    local oxyContainer = Instance.new("Frame")
    oxyContainer.Name = "OxygenCluster"
    oxyContainer.Size = UDim2.new(0, 160, 0, 6)
    oxyContainer.Position = UDim2.new(1, -190, 1, -50)
    oxyContainer.BackgroundColor3 = Color3.fromRGB(20, 20, 25)
    oxyContainer.BorderSizePixel = 0
    oxyContainer.Parent = gui

    local oxyFill = Instance.new("Frame")
    oxyFill.Name = "Fill"
    oxyFill.Size = UDim2.new(1, 0, 1, 0)
    oxyFill.BackgroundColor3 = Color3.fromRGB(56, 189, 248)
    oxyFill.BorderSizePixel = 0
    oxyFill.Parent = oxyContainer
    oxygenBar = oxyFill

    -- Analog VU Decibel Meter (#48)
    local vuContainer = Instance.new("Frame")
    vuContainer.Name = "VUMeter"
    vuContainer.Size = UDim2.new(0, 100, 0, 36)
    vuContainer.Position = UDim2.new(0, 30, 1, -85)
    vuContainer.BackgroundColor3 = Color3.fromRGB(20, 18, 14)
    vuContainer.BorderSizePixel = 1
    vuContainer.BorderColor3 = Color3.fromRGB(80, 65, 45)
    vuContainer.Parent = gui

    local vuLabel = Instance.new("TextLabel")
    vuLabel.Text = "MIC dB"
    vuLabel.Font = Enum.Font.Code
    vuLabel.TextSize = 10
    vuLabel.TextColor3 = Color3.fromRGB(180, 160, 120)
    vuLabel.Size = UDim2.new(1, 0, 0, 12)
    vuLabel.BackgroundTransparency = 1
    vuLabel.Parent = vuContainer

    local needle = Instance.new("Frame")
    needle.Name = "Needle"
    needle.Size = UDim2.new(0, 2, 0, 18)
    needle.Position = UDim2.new(0.1, 0, 0.45, 0)
    needle.BackgroundColor3 = Color3.fromRGB(239, 68, 68)
    needle.BorderSizePixel = 0
    needle.Parent = vuContainer
    vuNeedle = needle

    -- Crawlspace Indicator Banner (#3)
    local banner = Instance.new("TextLabel")
    banner.Name = "CrawlBanner"
    banner.Size = UDim2.new(0, 260, 0, 24)
    banner.Position = UDim2.new(0.5, -130, 0, 30)
    banner.BackgroundColor3 = Color3.fromRGB(30, 15, 10)
    banner.BackgroundTransparency = 0.3
    banner.TextColor3 = Color3.fromRGB(245, 158, 11)
    banner.Font = Enum.Font.SpecialElite
    banner.TextSize = 13
    banner.Text = "[CRAWLSPACE CEILING LOCKED]"
    banner.Visible = false
    banner.Parent = gui
    crawlspaceBanner = banner

    -- Keyring & Tools Inventory HUD (#15)
    local keys = Instance.new("TextLabel")
    keys.Name = "KeysLabel"
    keys.Size = UDim2.new(0, 220, 0, 20)
    keys.Position = UDim2.new(0, 30, 0, 30)
    keys.BackgroundTransparency = 1
    keys.TextColor3 = Color3.fromRGB(210, 200, 180)
    keys.Font = Enum.Font.Code
    keys.TextSize = 11
    keys.TextXAlignment = Enum.TextXAlignment.Left
    keys.Text = "KEYS: None"
    keys.Parent = gui
    keysLabel = keys

    -- Rage Tier Indicator (#27)
    local rage = Instance.new("TextLabel")
    rage.Name = "RageLabel"
    rage.Size = UDim2.new(0, 220, 0, 20)
    rage.Position = UDim2.new(1, -250, 0, 30)
    rage.BackgroundTransparency = 1
    rage.TextColor3 = Color3.fromRGB(220, 38, 38)
    rage.Font = Enum.Font.Code
    rage.TextSize = 11
    rage.TextXAlignment = Enum.TextXAlignment.Right
    rage.Text = "STALKER TIER I"
    rage.Parent = gui
    rageLabel = rage

    -- Weathered Lore Note Modal
    local modal = Instance.new("Frame")
    modal.Name = "NoteModal"
    modal.Size = UDim2.new(0, 480, 0, 340)
    modal.Position = UDim2.new(0.5, -240, 0.5, -170)
    modal.BackgroundColor3 = Color3.fromRGB(225, 215, 190)
    modal.BorderSizePixel = 2
    modal.BorderColor3 = Color3.fromRGB(90, 75, 60)
    modal.Visible = false
    modal.Parent = gui
    noteFrame = modal

    local noteText = Instance.new("TextLabel")
    noteText.Name = "Content"
    noteText.Size = UDim2.new(1, -40, 1, -60)
    noteText.Position = UDim2.new(0, 20, 0, 20)
    noteText.BackgroundTransparency = 1
    noteText.TextColor3 = Color3.fromRGB(40, 30, 25)
    noteText.Font = Enum.Font.SpecialElite
    noteText.TextSize = 18
    noteText.TextWrapped = true
    noteText.TextXAlignment = Enum.TextXAlignment.Left
    noteText.TextYAlignment = Enum.TextYAlignment.Top
    noteText.Text = ""
    noteText.Parent = modal
    noteTextLabel = noteText

    local noteCloseHint = Instance.new("TextLabel")
    noteCloseHint.Size = UDim2.new(1, 0, 0, 20)
    noteCloseHint.Position = UDim2.new(0, 0, 1, -25)
    noteCloseHint.BackgroundTransparency = 1
    noteCloseHint.TextColor3 = Color3.fromRGB(110, 95, 80)
    noteCloseHint.Font = Enum.Font.Gotham
    noteCloseHint.TextSize = 11
    noteCloseHint.Text = "[Press E or Click to Put Away]"
    noteCloseHint.Parent = modal

    -- Listen for server game state synchronization
    local syncEvent = Net.ClientGetEvent("GameStateSync")
    syncEvent.OnClientEvent:Connect(function(session: Types.GameState)
        HorrorHUD.OnGameStateSync(session)
    end)

    print("[HorrorHUD] Initialized.")
end

function HorrorHUD.SetPrompt(text: string)
    if promptLabel then
        promptLabel.Text = text
    end
end

function HorrorHUD.UpdateBattery(percentage: number)
    if batteryBar then
        batteryBar.Size = UDim2.new(math.clamp(percentage / 100, 0, 1), 0, 1, 0)
    end
end

function HorrorHUD.UpdateStamina(percentage: number)
    if staminaBar then
        staminaBar.Size = UDim2.new(math.clamp(percentage / 100, 0, 1), 0, 1, 0)
    end
end

function HorrorHUD.UpdateOxygen(percentage: number)
    if oxygenBar then
        oxygenBar.Size = UDim2.new(math.clamp(percentage / 100, 0, 1), 0, 1, 0)
    end
end

function HorrorHUD.UpdateDecibel(dbRatio: number)
    if vuNeedle then
        local pos = math.clamp(dbRatio, 0.05, 0.95)
        vuNeedle.Position = UDim2.new(pos, 0, 0.45, 0)
    end
end

function HorrorHUD.SetCrawlspaceLocked(isLocked: boolean)
    if crawlspaceBanner then
        crawlspaceBanner.Visible = isLocked
    end
end

function HorrorHUD.UpdateKeyring(keysText: string)
    if keysLabel then
        keysLabel.Text = keysText
    end
end

function HorrorHUD.UpdateRageTier(tier: number)
    if rageLabel then
        local roman = if tier == 1 then "I" elseif tier == 2 then "II" elseif tier == 3 then "III" else "IV"
        rageLabel.Text = "STALKER TIER " .. roman
    end
end

function HorrorHUD.ShowNote(text: string)
    if noteFrame and noteTextLabel then
        noteTextLabel.Text = text
        noteFrame.Visible = true
    end
end

function HorrorHUD.HideNote()
    if noteFrame then
        noteFrame.Visible = false
    end
end

function HorrorHUD.OnGameStateSync(session: Types.GameState)
    -- Updates objective trackers and solo challenge cards
end

return HorrorHUD

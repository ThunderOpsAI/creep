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
local UserInputService = game:GetService("UserInputService")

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
local objectiveLabel: TextLabel?
local padlockFrame: Frame?
local padlockDisplay: TextLabel?
local padlockStatus: TextLabel?
local enteredCode = ""
local summaryFrame: Frame?
local summaryTitle: TextLabel?
local summaryBody: TextLabel?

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

    local noteDismissBtn = Instance.new("TextButton")
    noteDismissBtn.Size = UDim2.new(1, 0, 1, 0)
    noteDismissBtn.BackgroundTransparency = 1
    noteDismissBtn.Text = ""
    noteDismissBtn.Parent = modal
    noteDismissBtn.MouseButton1Click:Connect(function()
        HorrorHUD.HideNote()
    end)

    -- Top-Left Live Objective Checklist Tracker
    local objContainer = Instance.new("Frame")
    objContainer.Name = "ObjectiveTracker"
    objContainer.Size = UDim2.new(0, 290, 0, 140)
    objContainer.Position = UDim2.new(0, 30, 0, 56)
    objContainer.BackgroundColor3 = Color3.fromRGB(14, 14, 18)
    objContainer.BackgroundTransparency = 0.35
    objContainer.BorderSizePixel = 1
    objContainer.BorderColor3 = Color3.fromRGB(70, 58, 45)
    objContainer.Visible = false
    objContainer.Parent = gui
    challengeFrame = objContainer

    UserInputService.InputBegan:Connect(function(input, gameProcessed)
        if not gameProcessed and input.KeyCode == Enum.KeyCode.Tab and challengeFrame then
            challengeFrame.Visible = not challengeFrame.Visible
        end
    end)

    local objText = Instance.new("TextLabel")
    objText.Name = "ObjectiveText"
    objText.Size = UDim2.new(1, -16, 1, -12)
    objText.Position = UDim2.new(0, 8, 0, 6)
    objText.BackgroundTransparency = 1
    objText.TextColor3 = Color3.fromRGB(225, 215, 195)
    objText.Font = Enum.Font.Code
    objText.TextSize = 12
    objText.TextWrapped = true
    objText.TextXAlignment = Enum.TextXAlignment.Left
    objText.TextYAlignment = Enum.TextYAlignment.Top
    objText.Text = "SAFE HOUSE LOBBY\n• Step onto Co-op or Solo Pod to begin"
    objText.Parent = objContainer
    objectiveLabel = objText

    -- Interactive 4-Digit Padlock Keypad Modal
    local padModal = Instance.new("Frame")
    padModal.Name = "PadlockModal"
    padModal.Size = UDim2.new(0, 260, 0, 340)
    padModal.Position = UDim2.new(0.5, -130, 0.5, -170)
    padModal.BackgroundColor3 = Color3.fromRGB(22, 20, 18)
    padModal.BorderSizePixel = 2
    padModal.BorderColor3 = Color3.fromRGB(160, 130, 65)
    padModal.Visible = false
    padModal.Parent = gui
    padlockFrame = padModal

    local padTitle = Instance.new("TextLabel")
    padTitle.Size = UDim2.new(1, 0, 0, 28)
    padTitle.BackgroundTransparency = 1
    padTitle.Text = "CELLAR COMBINATION LOCK"
    padTitle.TextColor3 = Color3.fromRGB(220, 190, 120)
    padTitle.Font = Enum.Font.GothamBold
    padTitle.TextSize = 13
    padTitle.Parent = padModal

    local padDisp = Instance.new("TextLabel")
    padDisp.Name = "CodeDisplay"
    padDisp.Size = UDim2.new(1, -24, 0, 40)
    padDisp.Position = UDim2.new(0, 12, 0, 32)
    padDisp.BackgroundColor3 = Color3.fromRGB(10, 10, 12)
    padDisp.TextColor3 = Color3.fromRGB(245, 225, 165)
    padDisp.Font = Enum.Font.Code
    padDisp.TextSize = 24
    padDisp.Text = "----"
    padDisp.Parent = padModal
    padlockDisplay = padDisp

    local padStat = Instance.new("TextLabel")
    padStat.Name = "Status"
    padStat.Size = UDim2.new(1, -24, 0, 18)
    padStat.Position = UDim2.new(0, 12, 0, 74)
    padStat.BackgroundTransparency = 1
    padStat.TextColor3 = Color3.fromRGB(200, 160, 110)
    padStat.Font = Enum.Font.Code
    padStat.TextSize = 11
    padStat.Text = "Enter 4-digit code"
    padStat.Parent = padModal
    padlockStatus = padStat

    local function refreshPadDisplay()
        if padlockDisplay then
            padlockDisplay.Text = enteredCode .. string.rep("-", 4 - #enteredCode)
        end
    end

    local function appendDigit(d: string)
        if #enteredCode < 4 then
            enteredCode ..= d
            refreshPadDisplay()
        end
    end

    local keys = { "1", "2", "3", "4", "5", "6", "7", "8", "9", "CLR", "0", "OK" }
    for idx, keyText in ipairs(keys) do
        local col = (idx - 1) % 3
        local row = math.floor((idx - 1) / 3)
        local btn = Instance.new("TextButton")
        btn.Size = UDim2.new(0, 72, 0, 44)
        btn.Position = UDim2.new(0, 16 + col * 78, 0, 100 + row * 50)
        btn.BackgroundColor3 = Color3.fromRGB(40, 36, 32)
        btn.TextColor3 = Color3.fromRGB(235, 225, 200)
        btn.Font = Enum.Font.GothamBold
        btn.TextSize = 16
        btn.Text = keyText
        btn.Parent = padModal
        btn.MouseButton1Click:Connect(function()
            if keyText == "CLR" then
                enteredCode = ""
                refreshPadDisplay()
            elseif keyText == "OK" then
                if #enteredCode == 4 then
                    Net.FireServer("SubmitPadlockCode", enteredCode)
                end
            else
                appendDigit(keyText)
            end
        end)
    end

    local padCloseBtn = Instance.new("TextButton")
    padCloseBtn.Size = UDim2.new(1, -32, 0, 26)
    padCloseBtn.Position = UDim2.new(0, 16, 1, -34)
    padCloseBtn.BackgroundColor3 = Color3.fromRGB(60, 28, 28)
    padCloseBtn.TextColor3 = Color3.fromRGB(235, 210, 210)
    padCloseBtn.Font = Enum.Font.Gotham
    padCloseBtn.TextSize = 12
    padCloseBtn.Text = "CLOSE [E]"
    padCloseBtn.Parent = padModal
    padCloseBtn.MouseButton1Click:Connect(function()
        HorrorHUD.CloseModals()
    end)

    -- Keyboard digit support while Padlock Modal is open
    UserInputService.InputBegan:Connect(function(input, gameProcessed)
        if not padlockFrame or not padlockFrame.Visible then return end
        local keyNum = input.KeyCode.Value - Enum.KeyCode.Zero.Value
        if keyNum >= 0 and keyNum <= 9 then
            appendDigit(tostring(keyNum))
        elseif input.KeyCode == Enum.KeyCode.Backspace then
            enteredCode = string.sub(enteredCode, 1, math.max(0, #enteredCode - 1))
            refreshPadDisplay()
        elseif input.KeyCode == Enum.KeyCode.Return and #enteredCode == 4 then
            Net.FireServer("SubmitPadlockCode", enteredCode)
        end
    end)

    -- Victory / Game Over Summary Modal
    local sumModal = Instance.new("Frame")
    sumModal.Name = "SummaryModal"
    sumModal.Size = UDim2.new(0, 440, 0, 280)
    sumModal.Position = UDim2.new(0.5, -220, 0.5, -140)
    sumModal.BackgroundColor3 = Color3.fromRGB(16, 14, 18)
    sumModal.BorderSizePixel = 2
    sumModal.BorderColor3 = Color3.fromRGB(190, 150, 75)
    sumModal.Visible = false
    sumModal.Parent = gui
    summaryFrame = sumModal

    local sumTitle = Instance.new("TextLabel")
    sumTitle.Size = UDim2.new(1, -24, 0, 38)
    sumTitle.Position = UDim2.new(0, 12, 0, 14)
    sumTitle.BackgroundTransparency = 1
    sumTitle.TextColor3 = Color3.fromRGB(240, 200, 110)
    sumTitle.Font = Enum.Font.GothamBold
    sumTitle.TextSize = 22
    sumTitle.Text = "ESCAPED THE CRAWLSPACE"
    sumTitle.Parent = sumModal
    summaryTitle = sumTitle

    local sumBody = Instance.new("TextLabel")
    sumBody.Size = UDim2.new(1, -32, 0, 145)
    sumBody.Position = UDim2.new(0, 16, 0, 60)
    sumBody.BackgroundTransparency = 1
    sumBody.TextColor3 = Color3.fromRGB(220, 215, 205)
    sumBody.Font = Enum.Font.Code
    sumBody.TextSize = 14
    sumBody.TextWrapped = true
    sumBody.TextYAlignment = Enum.TextYAlignment.Top
    sumBody.Text = ""
    sumBody.Parent = sumModal
    summaryBody = sumBody

    local playAgainBtn = Instance.new("TextButton")
    playAgainBtn.Size = UDim2.new(0, 240, 0, 40)
    playAgainBtn.Position = UDim2.new(0.5, -120, 1, -56)
    playAgainBtn.BackgroundColor3 = Color3.fromRGB(45, 95, 65)
    playAgainBtn.TextColor3 = Color3.fromRGB(240, 245, 240)
    playAgainBtn.Font = Enum.Font.GothamBold
    playAgainBtn.TextSize = 14
    playAgainBtn.Text = "PLAY AGAIN / RETURN TO LOBBY"
    playAgainBtn.Parent = sumModal
    playAgainBtn.MouseButton1Click:Connect(function()
        sumModal.Visible = false
        Net.FireServer("ReturnToLobby")
    end)

    -- Listen for server game state synchronization & UI modals
    local syncEvent = Net.ClientGetEvent("GameStateSync")
    syncEvent.OnClientEvent:Connect(function(session: Types.GameState)
        HorrorHUD.OnGameStateSync(session)
    end)

    local loreEvent = Net.ClientGetEvent("ShowLoreNote")
    loreEvent.OnClientEvent:Connect(function(text: string)
        HorrorHUD.ShowNote(text)
    end)

    local openPadlockEvent = Net.ClientGetEvent("OpenPadlockUI")
    openPadlockEvent.OnClientEvent:Connect(function(isPowered: boolean)
        enteredCode = ""
        refreshPadDisplay()
        if padlockStatus then
            padlockStatus.Text = if isPowered then "Enter 4-digit code" else "WARNING: Restore Fusebox Power first!"
        end
        if padlockFrame then
            padlockFrame.Visible = true
        end
    end)

    local padlockResultEvent = Net.ClientGetEvent("PadlockResult")
    padlockResultEvent.OnClientEvent:Connect(function(success: boolean, message: string)
        if padlockStatus then
            padlockStatus.Text = message
        end
        if success then
            task.delay(0.6, function()
                HorrorHUD.CloseModals()
            end)
        else
            enteredCode = ""
            refreshPadDisplay()
        end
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

function HorrorHUD.IsModalOpen(): boolean
    local noteOpen = noteFrame ~= nil and noteFrame.Visible
    local padOpen = padlockFrame ~= nil and padlockFrame.Visible
    return noteOpen or padOpen
end

function HorrorHUD.CloseModals()
    if noteFrame then
        noteFrame.Visible = false
    end
    if padlockFrame then
        padlockFrame.Visible = false
    end
end

function HorrorHUD.OnGameStateSync(session: Types.GameState)
    -- Update Rage Tier
    local tier = 1
    if session.Act == "Act1_Appalachian" then
        tier = math.clamp(session.FusesCollected + 1, 1, 4)
    elseif session.Act == "Act2_Gothic" then
        tier = math.clamp(session.SealsBroken + 1, 1, 4)
    elseif session.Act == "Act3_AbyssalMine" then
        tier = math.clamp((session.MineGeneratorsCharged or 0) + 1, 1, 4)
    end
    HorrorHUD.UpdateRageTier(tier)

    -- Update Live Top-Left Objective Checklist Tracker
    if objectiveLabel then
        local lines: { string } = {}
        if session.Act == "Lobby" then
            table.insert(lines, "SAFE HOUSE LOBBY")
            table.insert(lines, "• Step onto Co-op or Solo Pod to begin")
        elseif session.Act == "Act1_Appalachian" then
            table.insert(lines, "ACT I: APPALACHIAN ESTATE")
            table.insert(lines, string.format("[%s] Fuses: %d / %d", if session.FusesCollected >= session.FusesRequired then "X" else " ", session.FusesCollected, session.FusesRequired))
            table.insert(lines, string.format("[%s] Restore Breaker Power", if session.IsGeneratorRestored then "X" else " "))
            table.insert(lines, string.format("[%s] Unlock Cellar Padlock", if session.IsPadlockUnlocked then "X" else " "))
            table.insert(lines, "[ ] Descend Cellar Door")
        elseif session.Act == "Act2_Gothic" then
            table.insert(lines, "ACT II: SUNKEN GOTHIC CRYPT")
            table.insert(lines, string.format("[%s] Ritual Seals: %d / %d", if session.SealsBroken >= session.SealsRequired then "X" else " ", session.SealsBroken, session.SealsRequired))
            table.insert(lines, string.format("[%s] Open Iron Portcullis Gate", if session.IsGateUnlocked then "X" else " "))
            table.insert(lines, "[ ] Activate Crypt Descent Altar")
        elseif session.Act == "Act3_AbyssalMine" then
            local charged = session.MineGeneratorsCharged or 0
            local required = session.MineGeneratorsRequired or 3
            table.insert(lines, "ACT III: THE ABYSSAL MINE")
            table.insert(lines, string.format("[%s] Mine Generators: %d / %d", if charged >= required then "X" else " ", charged, required))
            table.insert(lines, "[ ] Activate Extraction Elevator")
        elseif session.Act == "Victory" then
            table.insert(lines, "ESCAPED! ALL 3 ACTS COMPLETE")
        end

        if session.IsSolo and session.SoloChallenges then
            local activeCount = 0
            for _, chal in pairs(session.SoloChallenges) do
                if not chal.IsFailed then
                    activeCount += 1
                end
            end
            table.insert(lines, string.format("SOLO CHALLENGES INTACT: %d/4", activeCount))
        end

        objectiveLabel.Text = table.concat(lines, "\n")
    end

    -- Check for Victory or Full Team Wipe
    local allDowned = false
    if session.Act ~= "Lobby" and session.Act ~= "Victory" and session.PlayerCount > 0 then
        local alive = 0
        for _, pStats in pairs(session.Players) do
            if not pStats.IsDowned and pStats.Health > 0 then
                alive += 1
            end
        end
        if alive == 0 then
            allDowned = true
        end
    end

    if summaryFrame and summaryTitle and summaryBody then
        if session.Act == "Victory" or allDowned then
            summaryTitle.Text = if session.Act == "Victory" then "ESCAPED THE CRAWLSPACE" else "CONSUMED BY THE DARK"
            summaryTitle.TextColor3 = if session.Act == "Victory" then Color3.fromRGB(110, 235, 145) else Color3.fromRGB(235, 80, 80)
            local mins = math.floor(session.ElapsedTime / 60)
            local secs = math.floor(session.ElapsedTime % 60)
            summaryBody.Text = string.format(
                "Mode: %s\nTime Elapsed: %02d:%02d\nFuses Collected: %d/%d\nRitual Seals Shattered: %d/%d\nMine Generators Charged: %d/%d",
                session.PlayerMode,
                mins,
                secs,
                session.FusesCollected,
                session.FusesRequired,
                session.SealsBroken,
                session.SealsRequired,
                session.MineGeneratorsCharged or 0,
                session.MineGeneratorsRequired or 3
            )
            summaryFrame.Visible = true
        else
            summaryFrame.Visible = false
        end
    end
end

return HorrorHUD

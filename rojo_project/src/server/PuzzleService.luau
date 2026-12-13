--!strict
--[[
    PuzzleService.luau
    Phase 4: Western Horror Puzzles & Progressive Unlocking
    Architecture: Rojo Server Module (ServerScriptService.Server.PuzzleService)

    Puzzles:
    - Act I: Multi-fuse circuit breaker restoration to power the cellar door,
      plus 4-digit combination padlock whose code is dynamically randomized and etched on hidden lore notes.
    - Act II: Gothic Ritual Seals shattering to release the heavy iron portcullis gate.
    - Dynamically scales required fuses (2 in Solo vs. 3 in Co-op) and seals (2 in Solo vs. 4 in Co-op).
]]

local Players = game:GetService("Players")
local ProximityPromptService = game:GetService("ProximityPromptService")
local Workspace = game:GetService("Workspace")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local GameManager = require(script.Parent.GameManager)
local StalkerAI = require(script.Parent.StalkerAI)

local PuzzleService = {}

function PuzzleService.Init()
    local interactEvent = Net.ServerGetEvent("InteractRequest")
    local submitCodeEvent = Net.ServerGetEvent("SubmitPadlockCode")
    local ventKickEvent = Net.ServerGetEvent("CrawlspaceVentKick")

    interactEvent.OnServerEvent:Connect(function(player, payload)
        PuzzleService.HandleInteraction(player, payload)
    end)

    submitCodeEvent.OnServerEvent:Connect(function(player, enteredCode)
        PuzzleService.ValidatePadlockCode(player, enteredCode)
    end)

    ventKickEvent.OnServerEvent:Connect(function(player, ventTarget)
        if ventTarget and ventTarget:IsA("Instance") then
            ventTarget:SetAttribute("IsOpen", true)
            if ventTarget:IsA("BasePart") then
                ventTarget.CanCollide = false
                ventTarget.Transparency = 0.8
            end
            local pos = if ventTarget:IsA("BasePart") then ventTarget.Position else ventTarget:GetPivot().Position
            StalkerAI.OnNoiseDetected(pos, 32, player, "VentKick")
            print(string.format("[PuzzleService] %s KICKED open crawl space vent grate at %s", player.Name, tostring(pos)))
        end
    end)

    -- Co-op Squad Radio Ping Broadcast (#118)
    local coopPingEvent = Net.ServerGetEvent("CoopPing")
    coopPingEvent.OnServerEvent:Connect(function(player, label: any, floorTag: any)
        if typeof(label) ~= "string" then
            return
        end
        local safeFloor = if typeof(floorTag) == "string" then floorTag else "Estate"
        local pos = Vector3.zero
        if player.Character and player.Character:FindFirstChild("HumanoidRootPart") then
            pos = (player.Character.HumanoidRootPart :: BasePart).Position
        end
        Net.FireAllClients("CoopPing", {
            Sender = player.Name,
            Label = label,
            Floor = safeFloor,
            Position = pos,
        })
    end)

    ProximityPromptService.PromptTriggered:Connect(function(prompt, player)
        local target = prompt.Parent
        local interactionType = prompt:GetAttribute("InteractionType")
        if not target or typeof(interactionType) ~= "string" then
            return
        end
        if interactionType == "ItemPickup" then
            local InventoryServer = require(script.Parent.InventoryServer)
            InventoryServer.HandleInteraction(player, {
                TargetInstance = target,
                InteractionType = "ItemPickup",
            })
        elseif interactionType == "HidingSpot" then
            local HidingSystem = require(script.Parent.HidingSystem)
            HidingSystem.EnterHiding(player, target)
        else
            PuzzleService.HandleInteraction(player, {
                TargetInstance = target,
                InteractionType = interactionType :: any,
            })
        end
    end)
end

function PuzzleService.HandleInteraction(player: Player, payload: Types.InteractionPayload)
    local target = payload.TargetInstance
    local session = GameManager.GetSession()

    -- Breaker interaction
    if payload.InteractionType == "Fusebox" then
        if session.FusesCollected >= session.FusesRequired and not session.IsGeneratorRestored then
            session.IsGeneratorRestored = true
            target:SetAttribute("IsPowered", true)
            print("[PuzzleService] Fusebox breaker RESTORED! Power delivered to cellar door lock.")
            Net.FireAllClients("GameStateSync", session)
            -- Breaker makes loud electrical hum
            if player.Character and player.Character:FindFirstChild("HumanoidRootPart") then
                local root = player.Character.HumanoidRootPart :: BasePart
                StalkerAI.OnNoiseDetected(root.Position, 30, player, "BreakerToggle")
            end
        else
            print(string.format("[PuzzleService] Fusebox missing fuses (%d/%d)", session.FusesCollected, session.FusesRequired))
        end

    -- Act II Ritual Seal interaction
    elseif payload.InteractionType == "RitualSeal" then
        if target:GetAttribute("IsBroken") ~= true then
            target:SetAttribute("IsBroken", true)
            session.SealsBroken += 1
            print(string.format("[PuzzleService] Ritual seal shattered (%d/%d)", session.SealsBroken, session.SealsRequired))
            
            if session.SealsBroken >= session.SealsRequired then
                session.IsGateUnlocked = true
                print("[PuzzleService] ALL SEALS SHATTERED! Gothic Iron Gate unlocked!")
                
                -- Raise Portcullis in Workspace
                local crypt = Workspace:FindFirstChild("Act2_GothicCrypt")
                if crypt then
                    local gate = crypt:FindFirstChild("GothicIronGate") :: BasePart?
                    if gate then
                        gate.CanCollide = false
                        gate.Transparency = 0.5
                    end
                end
            end
            Net.FireAllClients("GameStateSync", session)
        end

    -- Sound Decoy interaction (Sink / CRT TV)
    elseif payload.InteractionType == "SoundDecoy" then
        local isActive = not (target:GetAttribute("IsActive") == true)
        target:SetAttribute("IsActive", isActive)
        local decoyType = target:GetAttribute("DecoyType") or "decoy"
        print(string.format("[PuzzleService] %s decoy toggled: %s", tostring(decoyType), tostring(isActive)))
        if isActive then
            local pos = if target:IsA("BasePart") then target.Position else target:GetPivot().Position
            StalkerAI.OnNoiseDetected(pos, 35, nil, "SoundDecoy")
        end

    -- Shortcut Latch interaction
    elseif payload.InteractionType == "ShortcutLatch" then
        local act1 = Workspace:FindFirstChild("Act1_AppalachianEstate")
        if act1 then
            local door = act1:FindFirstChild("ShortcutDoor") :: BasePart?
            if door then
                door:SetAttribute("IsLocked", false)
                print("[PuzzleService] Shortcut door to Grand Hallway unlatched!")
            end
        end
        target:Destroy()

    -- Interactive Door toggle (FrontDoor / ShortcutDoor)
    elseif payload.InteractionType == "Door" then
        if target.Name == "CellarDoor" then
            if session.IsPadlockUnlocked and session.IsGeneratorRestored then
                print("[PuzzleService] Player descending through cellar door to Act II.")
                GameManager.TransitionToAct("Act2_Gothic")
                local act2Spawn = Vector3.new(0, -46, 395)
                for _, p in ipairs(Players:GetPlayers()) do
                    local char = p.Character
                    if char and char:FindFirstChild("HumanoidRootPart") then
                        (char.HumanoidRootPart :: BasePart).CFrame = CFrame.new(act2Spawn)
                    end
                end
            end
        else
            if target:GetAttribute("IsLocked") ~= true and target:GetAttribute("IsBarricaded") ~= true then
                local isOpen = not (target:GetAttribute("IsOpen") == true)
                target:SetAttribute("IsOpen", isOpen)
                if target:IsA("BasePart") then
                    target.CanCollide = not isOpen
                    target.Transparency = if isOpen then 0.65 else 0
                end
                print(string.format("[PuzzleService] Door %s toggled open: %s", target.Name, tostring(isOpen)))
            end
        end

    -- Crawlspace Vent Grate quiet unlatch (#4)
    elseif payload.InteractionType == "VentGrate" then
        local isOpen = not (target:GetAttribute("IsOpen") == true)
        target:SetAttribute("IsOpen", isOpen)
        if target:IsA("BasePart") then
            target.CanCollide = not isOpen
            target.Transparency = if isOpen then 0.7 else 0
        end
        print(string.format("[PuzzleService] Vent grate quietly toggled: %s", tostring(isOpen)))

    -- Steam Valve toggle (#8)
    elseif payload.InteractionType == "SteamValve" then
        local isClosed = not (target:GetAttribute("IsClosed") == true)
        target:SetAttribute("IsClosed", isClosed)
        local steamName = target:GetAttribute("SteamTarget")
        if typeof(steamName) == "string" and target.Parent then
            local steamPart = target.Parent:FindFirstChild(steamName)
            if steamPart and steamPart:IsA("BasePart") then
                steamPart.Transparency = if isClosed then 1 else 0.72
            end
        end
        print(string.format("[PuzzleService] Basement boiler steam valve set closed: %s", tostring(isClosed)))

    -- Drop Chute escape (#10)
    elseif payload.InteractionType == "DropChute" then
        if player.Character and player.Character:FindFirstChild("HumanoidRootPart") then
            local hrp = player.Character.HumanoidRootPart :: BasePart
            -- Teleport down to subfloor crawlspace trench
            hrp.CFrame = CFrame.new(hrp.Position.X, -0.6, hrp.Position.Z)
            print(string.format("[PuzzleService] %s slid down drop chute to sub-floor trench!", player.Name))
        end

    -- Dumbwaiter shaft (#16)
    elseif payload.InteractionType == "Dumbwaiter" then
        if player.Character and player.Character:FindFirstChild("HumanoidRootPart") then
            local hrp = player.Character.HumanoidRootPart :: BasePart
            local currY = hrp.Position.Y
            local newY = if currY > 4 then 0.5 elseif currY > -0.5 then 5.0 else 0.5
            hrp.CFrame = CFrame.new(hrp.Position.X, newY, hrp.Position.Z)
            print(string.format("[PuzzleService] Dumbwaiter moved %s to elevation %.1f", player.Name, newY))
        end

    -- Occult Book / Secret Study Alcove (#17)
    elseif payload.InteractionType == "OccultBook" then
        target:SetAttribute("IsPulled", true)
        local act1 = Workspace:FindFirstChild("Act1_AppalachianEstate")
        if act1 then
            local secretWall = act1:FindFirstChild("SecretBookcaseWall") :: BasePart?
            if secretWall then
                secretWall.CanCollide = false
                secretWall.Transparency = 0.8
                print("[PuzzleService] Secret occult study alcove swung open!")
            end
        end

    -- Storm Shutters (#19)
    elseif payload.InteractionType == "StormShutter" then
        local isLatched = not (target:GetAttribute("IsLatched") == true)
        target:SetAttribute("IsLatched", isLatched)
        print(string.format("[PuzzleService] Storm shutter latched: %s", tostring(isLatched)))

    -- Searchable Drawer (#36)
    elseif payload.InteractionType == "Drawer" then
        if target:GetAttribute("IsSearched") ~= true then
            target:SetAttribute("IsSearched", true)
            local lootType = target:GetAttribute("LootType") or "Battery"
            local stats = session.Players[player.UserId]
            if stats then
                if lootType == "Battery" then
                    stats.Battery = math.min(stats.MaxBattery, stats.Battery + GameConfig.PLAYER.BATTERY_RELOAD_AMOUNT)
                    Net.FireClient(player, "BatteryUpdated", stats.Battery)
                else
                    stats.Health = math.min(stats.MaxHealth, stats.Health + 35)
                end
            end
            print(string.format("[PuzzleService] %s searched drawer and found %s!", player.Name, tostring(lootType)))
        end

    -- Bone Chime disarm / trap (#38)
    elseif payload.InteractionType == "BoneChime" then
        local isDisarmed = target:GetAttribute("IsDisarmed") == true
        if not isDisarmed then
            target:SetAttribute("IsDisarmed", true)
            if target:IsA("BasePart") then
                target.Transparency = 0.85
            end
            print(string.format("[PuzzleService] %s carefully cut bone chime tripwire", player.Name))
        end

    -- Heavy Portcullis Gate Lever (#18)
    elseif payload.InteractionType == "HeavyGateLever" then
        target:SetAttribute("IsActivated", true)
        session.IsGateUnlocked = true
        local crypt = Workspace:FindFirstChild("Act2_GothicCrypt")
        if crypt then
            local gate = crypt:FindFirstChild("GothicIronGate") :: BasePart?
            if gate then
                gate.CanCollide = false
                gate.Transparency = 0.5
            end
        end
        Net.FireAllClients("GameStateSync", session)
        print("[PuzzleService] Heavy catacombs gate lever pulled!")

    -- Perk Workbench (#39/#46)
    elseif payload.InteractionType == "PerkWorkbench" then
        local perks: { Types.SurvivalPerk } = {
            "TunnelRat",
            "GreasedHinges",
            "Eveready",
            "IronNerves",
            "SilentSoles",
            "SteadyHands",
            "Hoarder",
            "Bloodhound",
        }
        local stats = session.Players[player.UserId]
        if stats then
            local currentIdx = 0
            for i, perkName in ipairs(perks) do
                if stats.EquippedPerk == perkName then
                    currentIdx = i
                    break
                end
            end
            local nextPerk = perks[(currentIdx % #perks) + 1]
            stats.EquippedPerk = nextPerk
            Net.FireClient(player, "ShowLoreNote", "WORKBENCH PERK EQUIPPED: " .. nextPerk .. "\n\nActive survival trait updated for this run.")
            Net.FireAllClients("GameStateSync", session)
            print(string.format("[PuzzleService] %s equipped survival perk: %s", player.Name, nextPerk))
        end

    -- VHS Tape Deck (#45)
    elseif payload.InteractionType == "VHSTapeDeck" then
        local transcript = "1974 ARCHIVE TAPE #04 - BLACKWOOD ESTATE\n\n[STATIC] ...the thing in the crawlspace listens for running feet. Cut the boiler steam, restore the breaker fuses, and read the Bible digits. If the pale wraith appears, blind it with your beam or camera flash [Q]."
        Net.FireClient(player, "ShowLoreNote", transcript)
        print(string.format("[PuzzleService] %s loaded recovered 1974 audio log tape", player.Name))

    -- Lore Note Inspection
    elseif payload.InteractionType == "LoreNote" then
        local noteText = target:GetAttribute("NoteText")
        if typeof(noteText) == "string" and #noteText > 0 then
            Net.FireClient(player, "ShowLoreNote", noteText)
        end

    -- Cellar Padlock Keypad Modal Trigger
    elseif payload.InteractionType == "Padlock" then
        if session.IsPadlockUnlocked then
            Net.FireClient(player, "ShowLoreNote", "The heavy brass padlock is already unlocked. Open the Cellar Door to descend.")
        else
            Net.FireClient(player, "OpenPadlockUI", session.IsGeneratorRestored)
        end

    -- Act III Mine Generator Fuel/Charge Node
    elseif payload.InteractionType == "MineGenerator" then
        if target:GetAttribute("IsCharged") ~= true then
            target:SetAttribute("IsCharged", true)
            if target:IsA("BasePart") then
                target.Color = Color3.fromRGB(70, 210, 120)
            end
            session.MineGeneratorsCharged = (session.MineGeneratorsCharged or 0) + 1
            if player.Character and player.Character:FindFirstChild("HumanoidRootPart") then
                local root = player.Character.HumanoidRootPart :: BasePart
                StalkerAI.OnNoiseDetected(root.Position, 34, player, "BreakerToggle")
            end
            Net.FireAllClients("GameStateSync", session)
            print(string.format("[PuzzleService] Mine Generator charged (%d/%d)", session.MineGeneratorsCharged or 0, session.MineGeneratorsRequired or 3))
        end

    -- Escape Altar (Act II -> Act III, and Act III -> Victory)
    elseif payload.InteractionType == "EscapeAltar" then
        if session.Act == "Act2_Gothic" then
            if session.IsGateUnlocked then
                print("[PuzzleService] Descending from Gothic Crypt into Act III: The Abyssal Mine!")
                GameManager.TransitionToAct("Act3_AbyssalMine")
                local act3Spawn = Vector3.new(0, -96, 695)
                for _, p in ipairs(Players:GetPlayers()) do
                    local char = p.Character
                    if char and char:FindFirstChild("HumanoidRootPart") then
                        (char.HumanoidRootPart :: BasePart).CFrame = CFrame.new(act3Spawn)
                    end
                end
            else
                Net.FireClient(player, "ShowLoreNote", "The Crypt Descent Altar is sealed. Shatter the Ritual Seals or pull the Heavy Gate Lever first.")
            end
        elseif session.Act == "Act3_AbyssalMine" then
            local charged = session.MineGeneratorsCharged or 0
            local required = session.MineGeneratorsRequired or 3
            if charged >= required then
                if target:GetAttribute("HoldoutComplete") == true then
                    print("[PuzzleService] EXTRACTION ELEVATOR ACTIVATED! VICTORY!")
                    GameManager.TransitionToAct("Victory")
                elseif target:GetAttribute("HoldoutStarted") ~= true then
                    target:SetAttribute("HoldoutStarted", true)
                    local holdSec = GameConfig.ACT3.ExtractionHoldoutSeconds or 30
                    Net.FireClient(player, "ShowLoreNote", string.format("EXTRACTION LIFT CALLED! Hold out for %d seconds while the cage descends!", holdSec))
                    if player.Character and player.Character:FindFirstChild("HumanoidRootPart") then
                        local root = player.Character.HumanoidRootPart :: BasePart
                        StalkerAI.OnNoiseDetected(root.Position, 55, player, "BreakerToggle")
                    end
                    task.delay(holdSec, function()
                        target:SetAttribute("HoldoutComplete", true)
                        Net.FireAllClients("GameStateSync", session)
                    end)
                else
                    Net.FireClient(player, "ShowLoreNote", "The Surface Extraction Lift is descending — hold your ground!")
                end
            else
                Net.FireClient(player, "ShowLoreNote", string.format("The Extraction Elevator lacks power. Charge all Mine Generators first (%d/%d).", charged, required))
            end
        end

    -- Phase 12 World Interactions (#81, #82, #83, #85, #88, #96)
    elseif payload.InteractionType == "Gramophone" then
        target:SetAttribute("IsPlaying", true)
        local pos = if target:IsA("BasePart") then target.Position else target:GetPivot().Position
        StalkerAI.OnNoiseDetected(pos, 48, player, "SoundDecoy")
        Net.FireAllClients("GameStateSync", session)

    elseif payload.InteractionType == "BreakableWall" then
        target:SetAttribute("IsBroken", true)
        if target:IsA("BasePart") then
            target.CanCollide = false
            target.Transparency = 0.9
        end
        local pos = if target:IsA("BasePart") then target.Position else target:GetPivot().Position
        StalkerAI.OnNoiseDetected(pos, 26, player, "VentKick")

    elseif payload.InteractionType == "GrandfatherClock" then
        target:SetAttribute("ChimeMaskUntil", os.clock() + 10)
        Net.FireClient(player, "ShowLoreNote", "GRANDFATHER CLOCK CHIME: Heavy bell tolls mask player footsteps for 10 seconds.")

    elseif payload.InteractionType == "SumpPump" then
        if target:GetAttribute("IsDrained") ~= true then
            target:SetAttribute("IsDrained", true)
            local pos = if target:IsA("BasePart") then target.Position else target:GetPivot().Position
            StalkerAI.OnNoiseDetected(pos, 24, player, "BreakerToggle")
            Net.FireAllClients("GameStateSync", session)
        end

    elseif payload.InteractionType == "MineCoalCart" then
        if target:GetAttribute("IsPushed") ~= true then
            target:SetAttribute("IsPushed", true)
            local pos = if target:IsA("BasePart") then target.Position else target:GetPivot().Position
            if target:IsA("BasePart") then
                target.Position = pos + Vector3.new(0, 0, -24)
            end
            StalkerAI.OnNoiseDetected(pos + Vector3.new(0, 0, -24), 52, player, "SoundDecoy")
        end

    elseif payload.InteractionType == "LockedMedicineCabinet" then
        if target:GetAttribute("IsOpened") ~= true then
            target:SetAttribute("IsOpened", true)
            local stats = session.Players[player.UserId]
            if stats then
                stats.Health = math.min(stats.MaxHealth, stats.Health + 40)
                stats.Sanity = math.min(stats.MaxSanity, stats.Sanity + 35)
                Net.FireClient(player, "SanityUpdated", stats.Sanity)
            end
            Net.FireAllClients("GameStateSync", session)
        end
    end
end

function PuzzleService.ValidatePadlockCode(player: Player, code: string): boolean
    local session = GameManager.GetSession()

    if not session.IsGeneratorRestored then
        print("[PuzzleService] Cannot unlock cellar door: Power not restored at fusebox!")
        Net.FireClient(player, "PadlockResult", false, "Restore Fusebox Power first!")
        return false
    end

    if code == session.PadlockCode then
        session.IsPadlockUnlocked = true
        print("[PuzzleService] PADLOCK SOLVED! Cellar door swings open!")
        
        -- Unlock Cellar Door in Workspace
        local act1 = Workspace:FindFirstChild("Act1_AppalachianEstate")
        if act1 then
            local door = act1:FindFirstChild("CellarDoor")
            if door then
                door:SetAttribute("IsLocked", false)
            end
        end

        Net.FireClient(player, "PadlockResult", true, "UNLOCKED")
        Net.FireAllClients("GameStateSync", session)
        return true
    else
        print(string.format("[PuzzleService] Invalid padlock code '%s' entered by %s", code, player.Name))
        Net.FireClient(player, "PadlockResult", false, "INVALID CODE")
        -- Failed lock rattle creates noise alert for Stalker
        if player.Character and player.Character:FindFirstChild("HumanoidRootPart") then
            local root = player.Character.HumanoidRootPart :: BasePart
            StalkerAI.OnNoiseDetected(root.Position, 25, player, "PuzzleFailed")
        end
        return false
    end
end

return PuzzleService

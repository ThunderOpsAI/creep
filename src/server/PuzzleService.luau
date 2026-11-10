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

local Workspace = game:GetService("Workspace")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local GameManager = require(script.Parent.GameManager)

local PuzzleService = {}

function PuzzleService.Init()
    local interactEvent = Net.ServerGetEvent("InteractRequest")
    local submitCodeEvent = Net.ServerGetEvent("SubmitPadlockCode")

    interactEvent.OnServerEvent:Connect(function(player, payload)
        PuzzleService.HandleInteraction(player, payload)
    end)

    submitCodeEvent.OnServerEvent:Connect(function(player, enteredCode)
        PuzzleService.ValidatePadlockCode(player, enteredCode)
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
                Net.FireServer("NoiseEmitted", player.Character.HumanoidRootPart.Position, 30, "BreakerToggle")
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
    end
end

function PuzzleService.ValidatePadlockCode(player: Player, code: string): boolean
    local session = GameManager.GetSession()

    if not session.IsGeneratorRestored then
        print("[PuzzleService] Cannot unlock cellar door: Power not restored at fusebox!")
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

        Net.FireAllClients("GameStateSync", session)
        return true
    else
        print(string.format("[PuzzleService] Invalid padlock code '%s' entered by %s", code, player.Name))
        -- Failed lock rattle creates noise alert for Stalker
        if player.Character and player.Character:FindFirstChild("HumanoidRootPart") then
            Net.FireServer("NoiseEmitted", player.Character.HumanoidRootPart.Position, 25, "PuzzleFailed")
        end
        return false
    end
end

return PuzzleService

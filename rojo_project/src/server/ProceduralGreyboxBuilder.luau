--!strict
--[[
    ProceduralGreyboxBuilder.luau
    Phase 1 & 5: Procedural Greybox Map & Rig Architecture
    Constructs the entire 100% playable greybox map and rig in Roblox Studio:
    - Safe House Lobby with Co-op & Solo Queue Pods and SurfaceGui/Billboard countdowns
    - Act I (6-Room Interconnected 1970s Appalachian Blackwood Estate):
        * Room 1: Entrance Porch & Foyer (Screen door, telephone, wardrobe)
        * Room 2: Grand Hallway (Persian runner, framed doorways with lintels into all rooms)
        * Room 3: Overgrown Dining Parlor (Banquet table, china cabinet, broken glass hazard, Fuse 1, note)
        * Room 4: Butcher's Kitchen & Pantry (Counter, sink sound decoy, meat chains hazard, stove Fuse 2, battery)
        * Room 5: Master Study (Desk, CRT TV sound decoy, Lore Note 2, Fuse 3, Wardrobe 3, shortcut door & latch)
        * Room 6: Utility Basement & Generator Room (Cellar divider with lintel, fusebox breaker panel, cellar door with padlock)
    - Act II (Subterranean Gothic Crypt: Stone Arches, Ritual Chamber, Iron Gate, Escape Altar)
    - Fully articulated procedural Stalker Monster Rig with Humanoid, Torso, Elongated Limbs, Glowing Eyes, and Sound Emitters.
    - All interactive objects registered via CollectionService tags.
]]

local CollectionService = game:GetService("CollectionService")
local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")

local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)

local ProceduralGreyboxBuilder = {}

-- Utility to create anchor parts
local function createPart(
    name: string,
    size: Vector3,
    cframe: CFrame,
    color: Color3,
    material: Enum.Material,
    parent: Instance,
    canCollide: boolean?
): Part
    local part = Instance.new("Part")
    part.Name = name
    part.Size = size
    part.CFrame = cframe
    part.Color = color
    part.Material = material
    part.Anchored = true
    part.CanCollide = if canCollide ~= nil then canCollide else true
    part.TopSurface = Enum.SurfaceType.Smooth
    part.BottomSurface = Enum.SurfaceType.Smooth
    part.CastShadow = true
    part.Parent = parent
    return part
end

local function addPrompt(
    parent: Instance,
    actionText: string,
    objectText: string,
    interactionType: string,
    distance: number?
): ProximityPrompt
    local prompt = Instance.new("ProximityPrompt")
    prompt.ActionText = actionText
    prompt.ObjectText = objectText
    prompt.KeyboardKeyCode = Enum.KeyCode.E
    prompt.HoldDuration = 0
    prompt.MaxActivationDistance = distance or 10
    prompt.RequiresLineOfSight = false
    prompt:SetAttribute("InteractionType", interactionType)
    prompt.Parent = parent
    return prompt
end

-- ==================== 1. SAFE HOUSE BUNKER LOBBY ====================
function ProceduralGreyboxBuilder.BuildLobby(): Model
    local lobbyModel = Instance.new("Model")
    lobbyModel.Name = "SafeHouseLobby"
    lobbyModel.Parent = Workspace

    -- Floor & Ceiling (Reinforced Timber Cabin Bunker)
    createPart(
        "LobbyFloor",
        Vector3.new(60, 2, 60),
        CFrame.new(0, 0, 0),
        Color3.fromRGB(55, 38, 25),
        Enum.Material.WoodPlanks,
        lobbyModel
    )

    -- Spawn Location
    local spawnLocation = Instance.new("SpawnLocation")
    spawnLocation.Name = "LobbySpawn"
    spawnLocation.Size = Vector3.new(8, 1, 8)
    spawnLocation.CFrame = CFrame.new(0, 1.5, 15)
    spawnLocation.Anchored = true
    spawnLocation.CanCollide = true
    spawnLocation.Enabled = true
    spawnLocation.Neutral = true
    spawnLocation.Transparency = 1
    spawnLocation.Duration = 0
    spawnLocation.Parent = lobbyModel

    -- Walls
    createPart("WallNorth", Vector3.new(60, 16, 2), CFrame.new(0, 9, -30), Color3.fromRGB(48, 34, 22), Enum.Material.Wood, lobbyModel)
    createPart("WallSouth", Vector3.new(60, 16, 2), CFrame.new(0, 9, 30), Color3.fromRGB(48, 34, 22), Enum.Material.Wood, lobbyModel)
    createPart("WallEast", Vector3.new(2, 16, 60), CFrame.new(30, 9, 0), Color3.fromRGB(48, 34, 22), Enum.Material.Wood, lobbyModel)
    createPart("WallWest", Vector3.new(2, 16, 60), CFrame.new(-30, 9, 0), Color3.fromRGB(48, 34, 22), Enum.Material.Wood, lobbyModel)
    createPart("Ceiling", Vector3.new(60, 2, 60), CFrame.new(0, 17, 0), Color3.fromRGB(40, 28, 18), Enum.Material.WoodPlanks, lobbyModel)

    -- Heavy Timber Support Pillars
    for _, pos in ipairs({ Vector3.new(-26, 9, -26), Vector3.new(26, 9, -26), Vector3.new(-26, 9, 26), Vector3.new(26, 9, 26) }) do
        createPart("BunkerPillar", Vector3.new(3, 16, 3), CFrame.new(pos), Color3.fromRGB(38, 25, 16), Enum.Material.Wood, lobbyModel)
    end

    -- Hanging Warm Lantern
    local lantern = createPart("CeilingLantern", Vector3.new(2, 3, 2), CFrame.new(0, 14, 0), Color3.fromRGB(240, 180, 70), Enum.Material.Neon, lobbyModel, false)
    local pointLight = Instance.new("PointLight")
    pointLight.Color = Color3.fromRGB(255, 200, 120)
    pointLight.Brightness = 2.5
    pointLight.Range = 45
    pointLight.Shadows = true
    pointLight.Parent = lantern

    -- Pod 1: Co-op Pod (1-4 Players) with Frame Arch & Cyan Beacon
    local coopPod = createPart("CoopQueuePod", Vector3.new(12, 1, 12), CFrame.new(-14, 1.2, -10), Color3.fromRGB(25, 45, 65), Enum.Material.SmoothPlastic, lobbyModel, false)
    createPart("CoopBorder", Vector3.new(12.4, 0.4, 12.4), CFrame.new(-14, 1.0, -10), Color3.fromRGB(60, 180, 240), Enum.Material.Neon, lobbyModel, false)

    local coopArchL = createPart("CoopArchL", Vector3.new(1, 12, 1), CFrame.new(-20, 7, -10), Color3.fromRGB(45, 50, 55), Enum.Material.Metal, lobbyModel)
    local coopArchR = createPart("CoopArchR", Vector3.new(1, 12, 1), CFrame.new(-8, 7, -10), Color3.fromRGB(45, 50, 55), Enum.Material.Metal, lobbyModel)
    local coopArchTop = createPart("CoopArchTop", Vector3.new(13, 1, 1), CFrame.new(-14, 13, -10), Color3.fromRGB(45, 50, 55), Enum.Material.Metal, lobbyModel)
    local coopBeacon = createPart("CoopBeacon", Vector3.new(1.2, 1.2, 1.2), CFrame.new(-14, 14, -10), Color3.fromRGB(80, 200, 255), Enum.Material.Neon, lobbyModel, false)
    local coopLight = Instance.new("PointLight")
    coopLight.Color = Color3.fromRGB(80, 200, 255)
    coopLight.Brightness = 1.8
    coopLight.Range = 16
    coopLight.Parent = coopBeacon

    local coopBillboard = Instance.new("BillboardGui")
    coopBillboard.Name = "StatusGui"
    coopBillboard.Size = UDim2.new(0, 220, 0, 70)
    coopBillboard.StudsOffset = Vector3.new(0, 6, 0)
    coopBillboard.AlwaysOnTop = true
    coopBillboard.Adornee = coopPod

    local coopLabel = Instance.new("TextLabel")
    coopLabel.Name = "Text"
    coopLabel.Size = UDim2.new(1, 0, 1, 0)
    coopLabel.BackgroundTransparency = 0.3
    coopLabel.BackgroundColor3 = Color3.fromRGB(15, 25, 35)
    coopLabel.TextColor3 = Color3.fromRGB(180, 220, 255)
    coopLabel.Font = Enum.Font.GothamBold
    coopLabel.TextSize = 14
    coopLabel.Text = "CO-OP SURVIVAL (1-4)\nStep to Queue [0/4]"
    coopLabel.Parent = coopBillboard
    coopBillboard.Parent = coopPod

    -- Pod 2: Solo Run Pod with Frame Arch & Red Beacon
    local soloPod = createPart("SoloQueuePod", Vector3.new(8, 1, 8), CFrame.new(14, 1.2, -10), Color3.fromRGB(60, 22, 22), Enum.Material.SmoothPlastic, lobbyModel, false)
    createPart("SoloBorder", Vector3.new(8.4, 0.4, 8.4), CFrame.new(14, 1.0, -10), Color3.fromRGB(240, 50, 50), Enum.Material.Neon, lobbyModel, false)

    local soloArchL = createPart("SoloArchL", Vector3.new(1, 12, 1), CFrame.new(10, 7, -10), Color3.fromRGB(45, 50, 55), Enum.Material.Metal, lobbyModel)
    local soloArchR = createPart("SoloArchR", Vector3.new(1, 12, 1), CFrame.new(18, 7, -10), Color3.fromRGB(45, 50, 55), Enum.Material.Metal, lobbyModel)
    local soloArchTop = createPart("SoloArchTop", Vector3.new(9, 1, 1), CFrame.new(14, 13, -10), Color3.fromRGB(45, 50, 55), Enum.Material.Metal, lobbyModel)
    local soloBeacon = createPart("SoloBeacon", Vector3.new(1.2, 1.2, 1.2), CFrame.new(14, 14, -10), Color3.fromRGB(255, 60, 60), Enum.Material.Neon, lobbyModel, false)
    local soloLight = Instance.new("PointLight")
    soloLight.Color = Color3.fromRGB(255, 60, 60)
    soloLight.Brightness = 1.8
    soloLight.Range = 16
    soloLight.Parent = soloBeacon

    local soloBillboard = Instance.new("BillboardGui")
    soloBillboard.Name = "StatusGui"
    soloBillboard.Size = UDim2.new(0, 200, 0, 70)
    soloBillboard.StudsOffset = Vector3.new(0, 6, 0)
    soloBillboard.AlwaysOnTop = true
    soloBillboard.Adornee = soloPod

    local soloLabel = Instance.new("TextLabel")
    soloLabel.Name = "Text"
    soloLabel.Size = UDim2.new(1, 0, 1, 0)
    soloLabel.BackgroundTransparency = 0.3
    soloLabel.BackgroundColor3 = Color3.fromRGB(35, 15, 15)
    soloLabel.TextColor3 = Color3.fromRGB(255, 150, 150)
    soloLabel.Font = Enum.Font.GothamBold
    soloLabel.TextSize = 14
    soloLabel.Text = "SOLO CHALLENGE\nLone Survivor Perks"
    soloLabel.Parent = soloBillboard
    soloBillboard.Parent = soloPod

    return lobbyModel
end

-- ==================== 2. ACT I: 1970s BLACKWOOD APPALACHIAN ESTATE ====================
function ProceduralGreyboxBuilder.BuildAct1(): Model
    local act1Model = Instance.new("Model")
    act1Model.Name = "Act1_AppalachianEstate"
    act1Model.Parent = Workspace

    local origin = Vector3.new(0, 0, 200)

    -- Forest Mud Floor
    createPart("ForestFloor", Vector3.new(160, 2, 160), CFrame.new(origin + Vector3.new(0, -1, 0)), Color3.fromRGB(28, 22, 16), Enum.Material.Mud, act1Model)

    -- Front Porch & Roof
    createPart("PorchFloor", Vector3.new(30, 2, 16), CFrame.new(origin + Vector3.new(0, 0.5, -45)), Color3.fromRGB(50, 36, 24), Enum.Material.WoodPlanks, act1Model)
    createPart("PorchSteps", Vector3.new(14, 1, 6), CFrame.new(origin + Vector3.new(0, 0.25, -54)), Color3.fromRGB(45, 32, 22), Enum.Material.WoodPlanks, act1Model)
    createPart("PorchRoof", Vector3.new(32, 1, 18), CFrame.new(origin + Vector3.new(0, 14, -45)), Color3.fromRGB(36, 26, 18), Enum.Material.Wood, act1Model)
    createPart("PorchPillarL", Vector3.new(2, 13, 2), CFrame.new(origin + Vector3.new(-13, 7, -52)), Color3.fromRGB(42, 30, 20), Enum.Material.Wood, act1Model)
    createPart("PorchPillarR", Vector3.new(2, 13, 2), CFrame.new(origin + Vector3.new(13, 7, -52)), Color3.fromRGB(42, 30, 20), Enum.Material.Wood, act1Model)

    -- Porch Tungsten Lantern
    local porchLantern = createPart("PorchLantern", Vector3.new(1.5, 2, 1.5), CFrame.new(origin + Vector3.new(0, 13, -42)), Color3.fromRGB(255, 170, 60), Enum.Material.Neon, act1Model, false)
    local pLight = Instance.new("PointLight")
    pLight.Color = Color3.fromRGB(255, 180, 80)
    pLight.Brightness = 2.4
    pLight.Range = 28
    pLight.Shadows = true
    pLight.Parent = porchLantern

    -- Estate Main Floor & Ceiling
    createPart("EstateFloor", Vector3.new(60, 2, 70), CFrame.new(origin + Vector3.new(0, 0.5, 0)), Color3.fromRGB(44, 32, 22), Enum.Material.WoodPlanks, act1Model)
    createPart("EstateCeiling", Vector3.new(60, 2, 70), CFrame.new(origin + Vector3.new(0, 16, 0)), Color3.fromRGB(36, 26, 18), Enum.Material.WoodPlanks, act1Model)

    -- Outer Walls with Framed Front Door Opening (Z = -35)
    createPart("EstateWallBack", Vector3.new(60, 16, 2), CFrame.new(origin + Vector3.new(0, 8.5, 35)), Color3.fromRGB(55, 42, 30), Enum.Material.Wood, act1Model)
    createPart("EstateWallLeft", Vector3.new(2, 16, 70), CFrame.new(origin + Vector3.new(-30, 8.5, 0)), Color3.fromRGB(55, 42, 30), Enum.Material.Wood, act1Model)
    createPart("EstateWallRight", Vector3.new(2, 16, 70), CFrame.new(origin + Vector3.new(30, 8.5, 0)), Color3.fromRGB(55, 42, 30), Enum.Material.Wood, act1Model)

    -- Front Wall Split around Screen Door: x: -30 to -3.5, x: 3.5 to 30, Lintel x: -3.5 to 3.5 y: 11 to 16
    createPart("WallFrontL", Vector3.new(26.5, 16, 2), CFrame.new(origin + Vector3.new(-16.75, 8.5, -35)), Color3.fromRGB(55, 42, 30), Enum.Material.Wood, act1Model)
    createPart("WallFrontR", Vector3.new(26.5, 16, 2), CFrame.new(origin + Vector3.new(16.75, 8.5, -35)), Color3.fromRGB(55, 42, 30), Enum.Material.Wood, act1Model)
    createPart("WallFrontLintel", Vector3.new(7, 5, 2), CFrame.new(origin + Vector3.new(0, 13.5, -35)), Color3.fromRGB(42, 30, 20), Enum.Material.Wood, act1Model)

    -- Front Screen Door
    local frontDoor = createPart("FrontDoor", Vector3.new(6.8, 11, 1), CFrame.new(origin + Vector3.new(0, 5.5, -35)), Color3.fromRGB(38, 24, 16), Enum.Material.Wood, act1Model)
    frontDoor:SetAttribute("IsLocked", false)
    frontDoor:SetAttribute("IsOpen", false)
    CollectionService:AddTag(frontDoor, GameConfig.TAGS.Door)
    addPrompt(frontDoor, "Open / Close", "Front Door", "Door", 10)
    frontDoor.Touched:Connect(function(hit)
        if frontDoor:GetAttribute("IsLocked") ~= true and frontDoor:GetAttribute("IsOpen") ~= true then
            local char = hit.Parent
            if char and Players:GetPlayerFromCharacter(char) then
                frontDoor:SetAttribute("IsOpen", true)
                frontDoor.CanCollide = false
                frontDoor.Transparency = 0.65
            end
        end
    end)

    -- ---------------- ROOM 1: ENTRANCE FOYER (Z: -35 to -20) ----------------
    -- Partition between Foyer and Grand Hallway at Z = -20 with Framed Archway
    createPart("FoyerWallL", Vector3.new(23, 16, 2), CFrame.new(origin + Vector3.new(-18.5, 8.5, -20)), Color3.fromRGB(52, 40, 28), Enum.Material.Wood, act1Model)
    createPart("FoyerWallR", Vector3.new(23, 16, 2), CFrame.new(origin + Vector3.new(18.5, 8.5, -20)), Color3.fromRGB(52, 40, 28), Enum.Material.Wood, act1Model)
    createPart("FoyerArchLintel", Vector3.new(14, 5, 2), CFrame.new(origin + Vector3.new(0, 13.5, -20)), Color3.fromRGB(42, 30, 20), Enum.Material.Wood, act1Model)

    -- Vintage Telephone Table & Rotary Phone
    local phoneTable = createPart("PhoneTable", Vector3.new(4, 3, 3), CFrame.new(origin + Vector3.new(10, 2, -28)), Color3.fromRGB(40, 28, 20), Enum.Material.WoodPlanks, act1Model)
    local phone = createPart("RotaryPhone", Vector3.new(1.5, 1, 1.5), CFrame.new(origin + Vector3.new(10, 4, -28)), Color3.fromRGB(20, 20, 20), Enum.Material.Metal, act1Model)
    phone:SetAttribute("DecoyType", "phone")
    phone:SetAttribute("IsActive", false)
    CollectionService:AddTag(phone, GameConfig.TAGS.SoundDecoy)
    addPrompt(phone, "Ring Phone", "Rotary Phone", "SoundDecoy", 9)

    -- Wardrobe #1 in Foyer
    ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_Foyer", CFrame.new(origin + Vector3.new(-12, 6, -28)), act1Model)

    -- Storm Shutter in Foyer Window
    local stormShutter = createPart("StormShutter_Foyer", Vector3.new(5, 6, 0.6), CFrame.new(origin + Vector3.new(-22, 6, -34)), Color3.fromRGB(45, 34, 24), Enum.Material.WoodPlanks, act1Model)
    stormShutter:SetAttribute("IsLatched", false)
    CollectionService:AddTag(stormShutter, GameConfig.TAGS.StormShutter)
    addPrompt(stormShutter, "Latch / Unlatch", "Storm Shutter", "StormShutter", 9)

    -- Perk Workbench & VHS Tape Deck in Foyer Corner
    local workbench = createPart("PerkWorkbench", Vector3.new(5, 3.2, 2.5), CFrame.new(origin + Vector3.new(20, 2.1, -28)), Color3.fromRGB(52, 38, 26), Enum.Material.WoodPlanks, act1Model)
    CollectionService:AddTag(workbench, GameConfig.TAGS.PerkWorkbench)
    addPrompt(workbench, "Cycle Perk", "Survival Workbench", "PerkWorkbench", 9)

    local vhsDeck = createPart("VHSTapeDeck", Vector3.new(2, 1, 1.5), CFrame.new(origin + Vector3.new(20, 4.2, -28)), Color3.fromRGB(28, 28, 32), Enum.Material.Metal, act1Model)
    CollectionService:AddTag(vhsDeck, GameConfig.TAGS.VHSTapeDeck)
    addPrompt(vhsDeck, "Play 1974 Tape", "VHS Tape Deck", "VHSTapeDeck", 9)

    -- ---------------- ROOM 2: GRAND HALLWAY (Z: -20 to 15, X: -10 to 10) ----------------
    -- Persian Runner Rug
    createPart("PersianRunner", Vector3.new(6, 0.2, 34), CFrame.new(origin + Vector3.new(0, 0.6, -2.5)), Color3.fromRGB(90, 25, 25), Enum.Material.Fabric, act1Model, false)

    -- West Partition (Separates Hallway & Dining Room at X = -10)
    createPart("WestPartitionN", Vector3.new(2, 16, 14), CFrame.new(origin + Vector3.new(-10, 8.5, -13)), Color3.fromRGB(50, 38, 26), Enum.Material.Wood, act1Model)
    createPart("WestDoorwayLintel", Vector3.new(2, 5, 8), CFrame.new(origin + Vector3.new(-10, 13.5, -2)), Color3.fromRGB(42, 30, 20), Enum.Material.Wood, act1Model)
    createPart("WestPartitionS", Vector3.new(2, 16, 13), CFrame.new(origin + Vector3.new(-10, 8.5, 8.5)), Color3.fromRGB(50, 38, 26), Enum.Material.Wood, act1Model)

    -- East Partition (Separates Hallway from Kitchen & Study at X = 10)
    createPart("EastPartitionN", Vector3.new(2, 16, 6), CFrame.new(origin + Vector3.new(10, 8.5, -17)), Color3.fromRGB(50, 38, 26), Enum.Material.Wood, act1Model)
    createPart("EastDoorwayLintelKitchen", Vector3.new(2, 5, 8), CFrame.new(origin + Vector3.new(10, 13.5, -10)), Color3.fromRGB(42, 30, 20), Enum.Material.Wood, act1Model)
    createPart("EastPartitionMid", Vector3.new(2, 16, 6), CFrame.new(origin + Vector3.new(10, 8.5, -3)), Color3.fromRGB(50, 38, 26), Enum.Material.Wood, act1Model)
    createPart("EastDoorwayLintelShortcut", Vector3.new(2, 5, 6), CFrame.new(origin + Vector3.new(10, 13.5, 3)), Color3.fromRGB(42, 30, 20), Enum.Material.Wood, act1Model)
    createPart("EastPartitionS", Vector3.new(2, 16, 6), CFrame.new(origin + Vector3.new(10, 8.5, 9)), Color3.fromRGB(50, 38, 26), Enum.Material.Wood, act1Model)

    -- Shortcut Door & Latch at X = 10, Z = 3
    local shortcutDoor = createPart("ShortcutDoor", Vector3.new(1, 11, 5.8), CFrame.new(origin + Vector3.new(10, 5.5, 3)), Color3.fromRGB(35, 22, 16), Enum.Material.Wood, act1Model)
    shortcutDoor:SetAttribute("IsLocked", true)
    shortcutDoor:SetAttribute("IsOpen", false)
    CollectionService:AddTag(shortcutDoor, GameConfig.TAGS.Door)
    addPrompt(shortcutDoor, "Open / Close", "Shortcut Door", "Door", 9)

    local shortcutLatch = createPart("ShortcutLatch", Vector3.new(0.6, 1.4, 0.6), CFrame.new(origin + Vector3.new(11, 5.5, 3)), Color3.fromRGB(80, 80, 85), Enum.Material.Metal, act1Model)
    shortcutLatch:SetAttribute("DoorTarget", "ShortcutDoor")
    CollectionService:AddTag(shortcutLatch, GameConfig.TAGS.ShortcutLatch)
    addPrompt(shortcutLatch, "Unlatch Shortcut", "Door Latch", "ShortcutLatch", 9)

    -- Bone Chime Tripwire across Grand Hallway
    local boneChime = createPart("BoneChime_Hallway", Vector3.new(6, 2.5, 0.6), CFrame.new(origin + Vector3.new(0, 5.5, 5)), Color3.fromRGB(215, 205, 185), Enum.Material.Plastic, act1Model, false)
    boneChime.Transparency = 0.25
    boneChime:SetAttribute("IsDisarmed", false)
    CollectionService:AddTag(boneChime, GameConfig.TAGS.BoneChime)
    addPrompt(boneChime, "Disarm Tripwire", "Bone Chime", "BoneChime", 9)
    local lastChimeTime = 0
    boneChime.Touched:Connect(function(hit)
        if boneChime:GetAttribute("IsDisarmed") == true then return end
        local char = hit.Parent
        if not char then return end
        local player = Players:GetPlayerFromCharacter(char)
        if player and os.clock() - lastChimeTime > 1.5 then
            lastChimeTime = os.clock()
            local root = char:FindFirstChild("HumanoidRootPart") :: BasePart?
            if root then
                local StalkerAI = require(script.Parent.StalkerAI)
                StalkerAI.OnNoiseDetected(root.Position, 34, player, "BoneChime")
            end
        end
    end)

    -- ---------------- ROOM 3: OVERGROWN DINING PARLOR (X: -30 to -10, Z: -20 to 15) ----------------
    local banquetTable = createPart("BanquetTable", Vector3.new(8, 3, 22), CFrame.new(origin + Vector3.new(-20, 2.5, -2)), Color3.fromRGB(40, 28, 20), Enum.Material.WoodPlanks, act1Model)
    local chinaCabinet = createPart("ChinaCabinet", Vector3.new(3, 10, 7), CFrame.new(origin + Vector3.new(-27, 6, -14)), Color3.fromRGB(36, 24, 18), Enum.Material.Wood, act1Model)

    -- Broken Glass Hazard Zone
    local glassHazard = createPart("HazardGlassDining", Vector3.new(10, 0.2, 8), CFrame.new(origin + Vector3.new(-22, 0.6, -14)), Color3.fromRGB(180, 210, 220), Enum.Material.Glass, act1Model, false)
    glassHazard.Transparency = 0.4
    CollectionService:AddTag(glassHazard, GameConfig.TAGS.HazardZone)
    glassHazard:SetAttribute("HazardType", "Glass")

    -- Server Touched Listener for Broken Glass
    local lastGlassNoise = 0
    glassHazard.Touched:Connect(function(hit)
        local char = hit.Parent
        if not char then return end
        local player = Players:GetPlayerFromCharacter(char)
        if player then
            local session = require(script.Parent.GameManager).GetSession()
            local pStats = session.Players[player.UserId]
            if pStats and not pStats.IsCrouching then
                if os.clock() - lastGlassNoise > 0.9 then
                    lastGlassNoise = os.clock()
                    local root = char:FindFirstChild("HumanoidRootPart") :: BasePart?
                    if root then
                        local StalkerAI = require(script.Parent.StalkerAI)
                        StalkerAI.OnNoiseDetected(root.Position, 28, player, "GlassHazard")
                    end
                end
            end
        end
    end)

    -- Sideboard & Fuse #1
    createPart("SideboardDining", Vector3.new(3, 3.5, 8), CFrame.new(origin + Vector3.new(-27, 2.2, 6)), Color3.fromRGB(42, 30, 22), Enum.Material.Wood, act1Model)
    ProceduralGreyboxBuilder.CreateFusePickup("Fuse_1", CFrame.new(origin + Vector3.new(-26, 4.8, 6)), act1Model)
    ProceduralGreyboxBuilder.CreateLoreNote("Note_Dining", CFrame.new(origin + Vector3.new(-20, 4.2, -2)), "1974 - I etched the first two digits into my bible: [CODE_P1]. Do not make noise when you hear the dragging in the walls.", act1Model)
    ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_Dining", CFrame.new(origin + Vector3.new(-26, 6, 12)), act1Model)

    -- ---------------- ROOM 4: BUTCHER'S KITCHEN & PANTRY (X: 10 to 30, Z: -20 to -2) ----------------
    -- Partition between Kitchen and Master Study at Z = -2
    createPart("KitchenStudyWallW", Vector3.new(7, 16, 2), CFrame.new(origin + Vector3.new(13.5, 8.5, -2)), Color3.fromRGB(50, 38, 26), Enum.Material.Wood, act1Model)
    createPart("KitchenStudyLintel", Vector3.new(6, 5, 2), CFrame.new(origin + Vector3.new(20, 13.5, -2)), Color3.fromRGB(42, 30, 20), Enum.Material.Wood, act1Model)
    createPart("KitchenStudyWallE", Vector3.new(7, 16, 2), CFrame.new(origin + Vector3.new(26.5, 8.5, -2)), Color3.fromRGB(50, 38, 26), Enum.Material.Wood, act1Model)

    -- Kitchen Counter & Sink Sound Decoy
    createPart("KitchenCounter", Vector3.new(4, 3.2, 12), CFrame.new(origin + Vector3.new(27, 2.1, -12)), Color3.fromRGB(60, 65, 70), Enum.Material.Metal, act1Model)
    local sinkDecoy = createPart("KitchenSinkDecoy", Vector3.new(2, 2, 2), CFrame.new(origin + Vector3.new(26.5, 4.5, -12)), Color3.fromRGB(80, 85, 90), Enum.Material.Metal, act1Model)
    sinkDecoy:SetAttribute("DecoyType", "sink")
    sinkDecoy:SetAttribute("IsActive", false)
    CollectionService:AddTag(sinkDecoy, GameConfig.TAGS.SoundDecoy)
    addPrompt(sinkDecoy, "Run Faucet", "Kitchen Sink", "SoundDecoy", 9)

    -- Searchable Kitchen Drawer
    local kitchenDrawer = createPart("Drawer_Kitchen", Vector3.new(2.5, 1.6, 2.5), CFrame.new(origin + Vector3.new(26.5, 2.4, -6)), Color3.fromRGB(58, 42, 30), Enum.Material.Wood, act1Model)
    kitchenDrawer:SetAttribute("IsSearched", false)
    kitchenDrawer:SetAttribute("LootType", "Battery")
    CollectionService:AddTag(kitchenDrawer, GameConfig.TAGS.Drawer)
    addPrompt(kitchenDrawer, "Search Drawer", "Pantry Drawer", "Drawer", 9)

    -- Dumbwaiter Shaft in Kitchen
    local dumbwaiter = createPart("Dumbwaiter_Kitchen", Vector3.new(3.5, 5, 3.5), CFrame.new(origin + Vector3.new(27, 3.5, -18)), Color3.fromRGB(48, 36, 26), Enum.Material.WoodPlanks, act1Model)
    CollectionService:AddTag(dumbwaiter, GameConfig.TAGS.Dumbwaiter)
    addPrompt(dumbwaiter, "Use Dumbwaiter", "Dumbwaiter Shaft", "Dumbwaiter", 9)

    -- Hanging Meat Chains Hazard Zone
    local chainsHazard = createPart("HazardChainsKitchen", Vector3.new(8, 8, 8), CFrame.new(origin + Vector3.new(19, 5, -12)), Color3.fromRGB(120, 120, 125), Enum.Material.Metal, act1Model, false)
    chainsHazard.Transparency = 0.7
    CollectionService:AddTag(chainsHazard, GameConfig.TAGS.HazardZone)
    chainsHazard:SetAttribute("HazardType", "Chains")

    local lastChainNoise = 0
    chainsHazard.Touched:Connect(function(hit)
        local char = hit.Parent
        if not char then return end
        local player = Players:GetPlayerFromCharacter(char)
        if player then
            local session = require(script.Parent.GameManager).GetSession()
            local pStats = session.Players[player.UserId]
            if pStats and not pStats.IsCrouching then
                if os.clock() - lastChainNoise > 1.0 then
                    lastChainNoise = os.clock()
                    local root = char:FindFirstChild("HumanoidRootPart") :: BasePart?
                    if root then
                        local StalkerAI = require(script.Parent.StalkerAI)
                        StalkerAI.OnNoiseDetected(root.Position, 24, player, "ChainHazard")
                    end
                end
            end
        end
    end)

    -- Rusted Stove with Fuse #2
    createPart("RustedStove", Vector3.new(4, 4, 4), CFrame.new(origin + Vector3.new(20, 2.5, -18)), Color3.fromRGB(45, 40, 38), Enum.Material.CorrodedMetal, act1Model)
    ProceduralGreyboxBuilder.CreateFusePickup("Fuse_2", CFrame.new(origin + Vector3.new(20, 5.2, -18)), act1Model)
    ProceduralGreyboxBuilder.CreateBatteryPickup("Battery_1", CFrame.new(origin + Vector3.new(27, 4.5, -16)), act1Model)

    -- ---------------- ROOM 5: MASTER STUDY & OCCULT DEN (X: 10 to 30, Z: -2 to 15) ----------------
    createPart("StudyDesk", Vector3.new(8, 3, 5), CFrame.new(origin + Vector3.new(22, 2.5, 6)), Color3.fromRGB(40, 28, 20), Enum.Material.WoodPlanks, act1Model)

    -- CRT TV Sound Decoy
    local tvDecoy = createPart("CRTTelevisionDecoy", Vector3.new(3, 3, 2.5), CFrame.new(origin + Vector3.new(16, 2.5, 12)), Color3.fromRGB(30, 26, 24), Enum.Material.SmoothPlastic, act1Model)
    tvDecoy:SetAttribute("DecoyType", "tv")
    tvDecoy:SetAttribute("IsActive", false)
    CollectionService:AddTag(tvDecoy, GameConfig.TAGS.SoundDecoy)
    addPrompt(tvDecoy, "Toggle Static", "1974 CRT TV", "SoundDecoy", 9)

    -- Occult Book & Secret Bookcase Wall in Study
    local secretWall = createPart("SecretBookcaseWall", Vector3.new(1.5, 11, 6), CFrame.new(origin + Vector3.new(28.5, 6, 8)), Color3.fromRGB(44, 30, 20), Enum.Material.Wood, act1Model)
    local occultBook = createPart("OccultBook_Study", Vector3.new(1.2, 0.4, 1.6), CFrame.new(origin + Vector3.new(27.4, 5.2, 7.2)), Color3.fromRGB(115, 28, 28), Enum.Material.Fabric, act1Model)
    occultBook:SetAttribute("IsPulled", false)
    CollectionService:AddTag(occultBook, GameConfig.TAGS.OccultBook)
    addPrompt(occultBook, "Pull Book", "Leather Grimoire", "OccultBook", 9)

    -- Searchable Study Desk Drawer & Drop Chute
    local studyDrawer = createPart("Drawer_Study", Vector3.new(2.5, 1.6, 2.5), CFrame.new(origin + Vector3.new(22, 2.0, 9)), Color3.fromRGB(52, 36, 24), Enum.Material.Wood, act1Model)
    studyDrawer:SetAttribute("IsSearched", false)
    studyDrawer:SetAttribute("LootType", "Bandage")
    CollectionService:AddTag(studyDrawer, GameConfig.TAGS.Drawer)
    addPrompt(studyDrawer, "Search Drawer", "Study Drawer", "Drawer", 9)

    local dropChute = createPart("DropChute_Study", Vector3.new(3.5, 1.5, 3.5), CFrame.new(origin + Vector3.new(14, 1.8, 8)), Color3.fromRGB(55, 58, 62), Enum.Material.CorrodedMetal, act1Model)
    CollectionService:AddTag(dropChute, GameConfig.TAGS.DropChute)
    addPrompt(dropChute, "Slide Down", "Crawlspace Drop Chute", "DropChute", 9)

    -- Sub-floor Crawlspace Trench Network (Y = -2.5) + Vent Grates
    createPart("CrawlspaceFloor", Vector3.new(54, 1, 56), CFrame.new(origin + Vector3.new(0, -3.5, 0)), Color3.fromRGB(26, 20, 16), Enum.Material.Slate, act1Model)
    local ventDining = createPart("VentGrate_Dining", Vector3.new(3.5, 3.5, 0.5), CFrame.new(origin + Vector3.new(-15, 2.2, 13.5)), Color3.fromRGB(70, 72, 76), Enum.Material.Metal, act1Model)
    ventDining:SetAttribute("IsOpen", false)
    CollectionService:AddTag(ventDining, GameConfig.TAGS.VentGrate)
    addPrompt(ventDining, "Unlatch / Kick", "Crawlspace Vent Grate", "VentGrate", 9)

    local ventHallway = createPart("VentGrate_Hallway", Vector3.new(3.5, 3.5, 0.5), CFrame.new(origin + Vector3.new(6, 2.2, -18.5)), Color3.fromRGB(70, 72, 76), Enum.Material.Metal, act1Model)
    ventHallway:SetAttribute("IsOpen", false)
    CollectionService:AddTag(ventHallway, GameConfig.TAGS.VentGrate)
    addPrompt(ventHallway, "Unlatch / Kick", "Crawlspace Vent Grate", "VentGrate", 9)

    -- Basement Steam Valve & Scalding Steam Jet
    local steamValve = createPart("SteamValve_Basement", Vector3.new(1.8, 1.8, 1.8), CFrame.new(origin + Vector3.new(12, 4.5, 26)), Color3.fromRGB(160, 45, 35), Enum.Material.CorrodedMetal, act1Model)
    steamValve:SetAttribute("IsClosed", false)
    CollectionService:AddTag(steamValve, GameConfig.TAGS.SteamValve)
    addPrompt(steamValve, "Turn Valve", "Boiler Steam Valve", "SteamValve", 9)

    local steamCloud = createPart("ScaldingSteamJet", Vector3.new(6, 6, 4), CFrame.new(origin + Vector3.new(6, 4, 26)), Color3.fromRGB(220, 225, 230), Enum.Material.SmoothPlastic, act1Model, false)
    steamCloud.Transparency = 0.72
    steamValve:SetAttribute("SteamTarget", "ScaldingSteamJet")

    -- Randomized Bonus Supply Spawns (Defense Item + Extra Battery + Key)
    local bonusAnchors = {
        origin + Vector3.new(-24, 4.2, -8),
        origin + Vector3.new(24, 4.2, -8),
        origin + Vector3.new(16, 4.2, 4),
        origin + Vector3.new(-16, 4.2, 24),
    }
    local idx1 = math.random(1, #bonusAnchors)
    local idx2 = (idx1 % #bonusAnchors) + 1
    ProceduralGreyboxBuilder.CreateDefensePickup("Flare_Estate1", CFrame.new(bonusAnchors[idx1]), "Flare", act1Model)
    ProceduralGreyboxBuilder.CreateBatteryPickup("Battery_Random", CFrame.new(bonusAnchors[idx2]), act1Model)

    ProceduralGreyboxBuilder.CreateLoreNote("Note_Attic", CFrame.new(origin + Vector3.new(22, 4.2, 6)), "1974 - The final padlock digits are [CODE_P2]. It hates bright sudden flashes. If it reaches the cellar stairs, pray.", act1Model)
    ProceduralGreyboxBuilder.CreateFusePickup("Fuse_3", CFrame.new(origin + Vector3.new(27, 4.2, 10)), act1Model)
    ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_Study", CFrame.new(origin + Vector3.new(26, 6, 2)), act1Model)

    -- ---------------- ROOM 6: UTILITY BASEMENT & CELLAR CORRIDOR (Z: 15 to 35) ----------------
    -- Partition between Grand Hallway and Utility Basement at Z = 15 with Framed Doorway
    createPart("CellarWallL", Vector3.new(25, 16, 2), CFrame.new(origin + Vector3.new(-17.5, 8.5, 15)), Color3.fromRGB(50, 38, 26), Enum.Material.Wood, act1Model)
    createPart("CellarWallR", Vector3.new(25, 16, 2), CFrame.new(origin + Vector3.new(17.5, 8.5, 15)), Color3.fromRGB(50, 38, 26), Enum.Material.Wood, act1Model)
    createPart("CellarArchLintel", Vector3.new(10, 5, 2), CFrame.new(origin + Vector3.new(0, 13.5, 15)), Color3.fromRGB(42, 30, 20), Enum.Material.Wood, act1Model)

    -- Fusebox Breaker Unit (Tagged FuseboxBreaker)
    local fusebox = createPart("FuseboxUnit", Vector3.new(3, 4, 1.5), CFrame.new(origin + Vector3.new(-15, 6, 33.5)), Color3.fromRGB(65, 70, 75), Enum.Material.Metal, act1Model)
    fusebox:SetAttribute("FusesInstalled", 0)
    fusebox:SetAttribute("IsPowered", false)
    CollectionService:AddTag(fusebox, GameConfig.TAGS.Fusebox)
    addPrompt(fusebox, "Install Fuses", "Breaker Box", "Fusebox", 10)

    local fuseboxBulb = createPart("FuseboxStatusLight", Vector3.new(0.6, 0.6, 0.6), CFrame.new(origin + Vector3.new(-15, 8.2, 33.2)), Color3.fromRGB(255, 30, 30), Enum.Material.Neon, act1Model, false)
    local fbLight = Instance.new("PointLight")
    fbLight.Color = Color3.fromRGB(255, 30, 30)
    fbLight.Brightness = 1.4
    fbLight.Range = 10
    fbLight.Parent = fuseboxBulb

    -- Locked Basement/Cellar Door with Heavy Padlock
    local cellarDoor = createPart("CellarDoor", Vector3.new(6.8, 11, 1.5), CFrame.new(origin + Vector3.new(0, 5.5, 34.5)), Color3.fromRGB(32, 18, 12), Enum.Material.WoodPlanks, act1Model)
    cellarDoor:SetAttribute("IsLocked", true)
    cellarDoor:SetAttribute("IsOpen", false)
    CollectionService:AddTag(cellarDoor, GameConfig.TAGS.Door)
    addPrompt(cellarDoor, "Open Cellar", "Cellar Door", "Door", 10)

    local padlock = createPart("CellarPadlock", Vector3.new(1.2, 1.6, 0.8), CFrame.new(origin + Vector3.new(1.5, 6, 33.8)), Color3.fromRGB(160, 140, 50), Enum.Material.Metal, act1Model)
    CollectionService:AddTag(padlock, GameConfig.TAGS.Padlock)
    addPrompt(padlock, "Enter Code", "Padlock", "Padlock", 10)

    -- Monster Patrol Waypoints (Navigating through real framed doorways)
    local patrolWaypoints = {
        Vector3.new(0, 3, -28),     -- Room 1: Foyer
        Vector3.new(0, 3, -20),     -- Doorway: Foyer <-> Hallway
        Vector3.new(0, 3, -13),     -- Room 2: Grand Hallway North
        Vector3.new(-10, 3, -2),    -- Doorway: Hallway <-> Dining Parlor
        Vector3.new(-20, 3, -2),    -- Room 3: Dining Parlor Center
        Vector3.new(-20, 3, 10),    -- Room 3: Dining Parlor South
        Vector3.new(-10, 3, -2),    -- Doorway: Dining <-> Hallway
        Vector3.new(0, 3, 0),       -- Room 2: Grand Hallway Mid
        Vector3.new(10, 3, -10),    -- Doorway: Hallway <-> Butcher Kitchen
        Vector3.new(20, 3, -12),    -- Room 4: Kitchen
        Vector3.new(20, 3, -2),     -- Doorway: Kitchen <-> Study
        Vector3.new(20, 3, 8),      -- Room 5: Study
        Vector3.new(20, 3, -2),     -- Doorway: Study <-> Kitchen
        Vector3.new(10, 3, -10),    -- Doorway: Kitchen <-> Hallway
        Vector3.new(0, 3, 8),       -- Room 2: Grand Hallway South
        Vector3.new(0, 3, 15),      -- Doorway: Hallway <-> Cellar Corridor
        Vector3.new(0, 3, 26),      -- Room 6: Cellar Hatch Corridor
    }

    for i, pos in ipairs(patrolWaypoints) do
        local node = createPart("PatrolNode_" .. i, Vector3.new(2, 0.5, 2), CFrame.new(origin + pos), Color3.fromRGB(120, 30, 30), Enum.Material.Neon, act1Model, false)
        node.Transparency = 1
        node:SetAttribute("Act", "Act1_Appalachian")
        CollectionService:AddTag(node, GameConfig.TAGS.PatrolNode)
    end

    return act1Model
end

-- ==================== 3. ACT II: SUBTERRANEAN GOTHIC CRYPT ====================
function ProceduralGreyboxBuilder.BuildAct2(): Model
    local act2Model = Instance.new("Model")
    act2Model.Name = "Act2_GothicCrypt"
    act2Model.Parent = Workspace

    local origin = Vector3.new(0, -50, 450)

    -- Stone Crypt Corridor & Vaulted Arches
    createPart("CryptFloor", Vector3.new(50, 2, 140), CFrame.new(origin + Vector3.new(0, 0, 0)), Color3.fromRGB(25, 25, 30), Enum.Material.Cobblestone, act2Model)
    createPart("CryptCeiling", Vector3.new(50, 2, 140), CFrame.new(origin + Vector3.new(0, 20, 0)), Color3.fromRGB(20, 20, 25), Enum.Material.Slate, act2Model)
    createPart("CryptWallL", Vector3.new(2, 20, 140), CFrame.new(origin + Vector3.new(-25, 10, 0)), Color3.fromRGB(30, 30, 35), Enum.Material.Cobblestone, act2Model)
    createPart("CryptWallR", Vector3.new(2, 20, 140), CFrame.new(origin + Vector3.new(25, 10, 0)), Color3.fromRGB(30, 30, 35), Enum.Material.Cobblestone, act2Model)

    -- Vaulted Gothic Arches
    for z = -50, 50, 25 do
        createPart("ArchL_" .. z, Vector3.new(3, 18, 3), CFrame.new(origin + Vector3.new(-20, 9, z)), Color3.fromRGB(45, 45, 52), Enum.Material.Slate, act2Model)
        createPart("ArchR_" .. z, Vector3.new(3, 18, 3), CFrame.new(origin + Vector3.new(20, 9, z)), Color3.fromRGB(45, 45, 52), Enum.Material.Slate, act2Model)
        createPart("ArchBeam_" .. z, Vector3.new(43, 3, 3), CFrame.new(origin + Vector3.new(0, 18, z)), Color3.fromRGB(45, 45, 52), Enum.Material.Slate, act2Model)
    end

    -- Flickering Oil Brazier
    createPart("Brazier", Vector3.new(3, 4, 3), CFrame.new(origin + Vector3.new(0, 2, -30)), Color3.fromRGB(50, 50, 50), Enum.Material.Metal, act2Model)
    local flame = createPart("BrazierFlame", Vector3.new(1.5, 1.5, 1.5), CFrame.new(origin + Vector3.new(0, 4.5, -30)), Color3.fromRGB(255, 130, 40), Enum.Material.Neon, act2Model, false)
    local fireLight = Instance.new("PointLight")
    fireLight.Color = Color3.fromRGB(255, 140, 50)
    fireLight.Brightness = 2.0
    fireLight.Range = 30
    fireLight.Parent = flame

    -- Massive Iron Portcullis Gate
    local ironGate = createPart("GothicIronGate", Vector3.new(30, 18, 2), CFrame.new(origin + Vector3.new(0, 10, 40)), Color3.fromRGB(35, 35, 40), Enum.Material.DiamondPlate, act2Model)
    ironGate:SetAttribute("IsUnlocked", false)
    CollectionService:AddTag(ironGate, GameConfig.TAGS.Door)

    -- Ritual Seals (Tagged RitualSealGate)
    ProceduralGreyboxBuilder.CreateRitualSeal("Seal_1", CFrame.new(origin + Vector3.new(-18, 5, 10)), act2Model)
    ProceduralGreyboxBuilder.CreateRitualSeal("Seal_2", CFrame.new(origin + Vector3.new(18, 5, 10)), act2Model)
    ProceduralGreyboxBuilder.CreateRitualSeal("Seal_3", CFrame.new(origin + Vector3.new(-18, 5, -15)), act2Model)
    ProceduralGreyboxBuilder.CreateRitualSeal("Seal_4", CFrame.new(origin + Vector3.new(18, 5, -15)), act2Model)

    -- Stun Flare Pickups (Tagged DefenseItemPickup)
    ProceduralGreyboxBuilder.CreateDefensePickup("Flare_Crypt1", CFrame.new(origin + Vector3.new(0, 3, -10)), "Flare", act2Model)
    ProceduralGreyboxBuilder.CreateDefensePickup("Ward_Crypt2", CFrame.new(origin + Vector3.new(-10, 3, 25)), "OccultWard", act2Model)

    -- Boiler Steam Valve & Heavy Gate Lever in Crypt
    local cryptSteamValve = createPart("SteamValve_Crypt", Vector3.new(1.8, 1.8, 1.8), CFrame.new(origin + Vector3.new(-16, 4.5, -25)), Color3.fromRGB(160, 45, 35), Enum.Material.CorrodedMetal, act2Model)
    cryptSteamValve:SetAttribute("IsClosed", false)
    CollectionService:AddTag(cryptSteamValve, GameConfig.TAGS.SteamValve)
    addPrompt(cryptSteamValve, "Close Boiler Valve", "Crypt Steam Valve", "SteamValve", 10)

    local gateLever = createPart("HeavyGateLever", Vector3.new(1.5, 4, 1.5), CFrame.new(origin + Vector3.new(16, 4, 34)), Color3.fromRGB(95, 85, 75), Enum.Material.CorrodedMetal, act2Model)
    gateLever:SetAttribute("IsActivated", false)
    CollectionService:AddTag(gateLever, GameConfig.TAGS.HeavyGateLever)
    addPrompt(gateLever, "Pull Gate Lever", "Portcullis Lever", "HeavyGateLever", 10)

    -- Crypt Hiding Wardrobes
    ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_CryptNorth", CFrame.new(origin + Vector3.new(-21, 6, -35)), act2Model)
    ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_CryptSouth", CFrame.new(origin + Vector3.new(21, 6, 20)), act2Model)

    -- Escape Altar (Descends to Act III: The Abyssal Mine)
    local altar = createPart("EscapeAltar", Vector3.new(12, 3, 8), CFrame.new(origin + Vector3.new(0, 1.5, 60)), Color3.fromRGB(40, 40, 50), Enum.Material.Slate, act2Model)
    altar:SetAttribute("IsEscapeTrigger", true)
    CollectionService:AddTag(altar, GameConfig.TAGS.EscapeAltar)
    addPrompt(altar, "Descend to Abyssal Mine", "Crypt Descent Altar", "EscapeAltar", 12)

    -- Act II Patrol Nodes (Northern Ossuary, Sunken Nave, Ritual Chamber)
    local act2PatrolWaypoints = {
        Vector3.new(0, 3, -50),
        Vector3.new(-12, 3, -25),
        Vector3.new(12, 3, -25),
        Vector3.new(0, 3, 0),
        Vector3.new(-12, 3, 20),
        Vector3.new(12, 3, 20),
        Vector3.new(0, 3, 35),
        Vector3.new(0, 3, 55),
    }
    for i, pos in ipairs(act2PatrolWaypoints) do
        local node = createPart("Act2_PatrolNode_" .. i, Vector3.new(2, 0.5, 2), CFrame.new(origin + pos), Color3.fromRGB(120, 30, 30), Enum.Material.Neon, act2Model, false)
        node.Transparency = 1
        node:SetAttribute("Act", "Act2_Gothic")
        CollectionService:AddTag(node, GameConfig.TAGS.PatrolNode)
    end

    return act2Model
end

-- ==================== 3B. ACT III: THE ABYSSAL MINE ====================
function ProceduralGreyboxBuilder.BuildAct3(): Model
    local act3Model = Instance.new("Model")
    act3Model.Name = "Act3_AbyssalMine"
    act3Model.Parent = Workspace

    local origin = Vector3.new(0, -100, 750)

    -- Mine Floor, Ceiling & Rock Tunnel Walls
    createPart("MineFloor", Vector3.new(60, 2, 140), CFrame.new(origin + Vector3.new(0, 0, 0)), Color3.fromRGB(28, 24, 22), Enum.Material.Rock, act3Model)
    createPart("MineCeiling", Vector3.new(60, 2, 140), CFrame.new(origin + Vector3.new(0, 18, 0)), Color3.fromRGB(20, 18, 16), Enum.Material.Rock, act3Model)
    createPart("MineWallL", Vector3.new(2, 18, 140), CFrame.new(origin + Vector3.new(-30, 9, 0)), Color3.fromRGB(32, 26, 22), Enum.Material.Rock, act3Model)
    createPart("MineWallR", Vector3.new(2, 18, 140), CFrame.new(origin + Vector3.new(30, 9, 0)), Color3.fromRGB(32, 26, 22), Enum.Material.Rock, act3Model)
    createPart("MineWallBack", Vector3.new(60, 18, 2), CFrame.new(origin + Vector3.new(0, 9, -70)), Color3.fromRGB(32, 26, 22), Enum.Material.Rock, act3Model)
    createPart("MineWallFront", Vector3.new(60, 18, 2), CFrame.new(origin + Vector3.new(0, 9, 70)), Color3.fromRGB(32, 26, 22), Enum.Material.Rock, act3Model)

    -- Timber Support Beams & Hanging Lanterns
    for z = -55, 55, 22 do
        createPart("MineBeamL_" .. z, Vector3.new(2.5, 17, 2.5), CFrame.new(origin + Vector3.new(-24, 8.5, z)), Color3.fromRGB(58, 40, 26), Enum.Material.Wood, act3Model)
        createPart("MineBeamR_" .. z, Vector3.new(2.5, 17, 2.5), CFrame.new(origin + Vector3.new(24, 8.5, z)), Color3.fromRGB(58, 40, 26), Enum.Material.Wood, act3Model)
        createPart("MineBeamTop_" .. z, Vector3.new(50, 2.5, 2.5), CFrame.new(origin + Vector3.new(0, 16.5, z)), Color3.fromRGB(58, 40, 26), Enum.Material.Wood, act3Model)
    end

    local mineLantern = createPart("MineLantern", Vector3.new(1.5, 2, 1.5), CFrame.new(origin + Vector3.new(0, 14, -45)), Color3.fromRGB(255, 150, 60), Enum.Material.Neon, act3Model, false)
    local mLight = Instance.new("PointLight")
    mLight.Color = Color3.fromRGB(255, 160, 70)
    mLight.Brightness = 2.0
    mLight.Range = 35
    mLight.Parent = mineLantern

    -- Ore Cart Cover Props
    createPart("OreCart_1", Vector3.new(6, 4.5, 9), CFrame.new(origin + Vector3.new(-10, 3.25, -20)), Color3.fromRGB(60, 58, 55), Enum.Material.CorrodedMetal, act3Model)
    createPart("OreCart_2", Vector3.new(6, 4.5, 9), CFrame.new(origin + Vector3.new(10, 3.25, 10)), Color3.fromRGB(60, 58, 55), Enum.Material.CorrodedMetal, act3Model)

    -- 3 Mine Generator Fuel/Charge Nodes
    local genOffsets = {
        Vector3.new(-20, 3, -30),
        Vector3.new(20, 3, 0),
        Vector3.new(-20, 3, 30),
    }
    for i, offset in ipairs(genOffsets) do
        local gen = createPart("MineGenerator_" .. i, Vector3.new(3.5, 4, 3.5), CFrame.new(origin + offset), Color3.fromRGB(140, 65, 35), Enum.Material.CorrodedMetal, act3Model)
        gen:SetAttribute("IsCharged", false)
        CollectionService:AddTag(gen, GameConfig.TAGS.MineGenerator)
        addPrompt(gen, "Fuel & Charge", "Mine Generator #" .. i, "MineGenerator", 10)
    end

    -- Hiding Wardrobes & Defense Supplies
    ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_MineWest", CFrame.new(origin + Vector3.new(-25, 6, 0)), act3Model)
    ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_MineEast", CFrame.new(origin + Vector3.new(25, 6, -35)), act3Model)
    ProceduralGreyboxBuilder.CreateDefensePickup("Flare_Mine1", CFrame.new(origin + Vector3.new(0, 3, -15)), "Flare", act3Model)
    ProceduralGreyboxBuilder.CreateBatteryPickup("Battery_Mine1", CFrame.new(origin + Vector3.new(0, 3, 20)), act3Model)

    -- Final Extraction Mine Elevator
    local elevator = createPart("ExtractionMineElevator", Vector3.new(14, 2, 12), CFrame.new(origin + Vector3.new(0, 1.5, 58)), Color3.fromRGB(75, 80, 85), Enum.Material.DiamondPlate, act3Model)
    elevator:SetAttribute("IsEscapeTrigger", true)
    CollectionService:AddTag(elevator, GameConfig.TAGS.EscapeAltar)
    addPrompt(elevator, "Activate Extraction Elevator", "Mine Extraction Elevator", "EscapeAltar", 12)

    -- Act III Patrol Nodes
    local act3PatrolWaypoints = {
        Vector3.new(0, 3, -50),
        Vector3.new(-16, 3, -25),
        Vector3.new(16, 3, -25),
        Vector3.new(0, 3, 0),
        Vector3.new(-16, 3, 25),
        Vector3.new(16, 3, 25),
        Vector3.new(0, 3, 45),
    }
    for i, pos in ipairs(act3PatrolWaypoints) do
        local node = createPart("Act3_PatrolNode_" .. i, Vector3.new(2, 0.5, 2), CFrame.new(origin + pos), Color3.fromRGB(120, 30, 30), Enum.Material.Neon, act3Model, false)
        node.Transparency = 1
        node:SetAttribute("Act", "Act3_AbyssalMine")
        CollectionService:AddTag(node, GameConfig.TAGS.PatrolNode)
    end

    return act3Model
end

-- ==================== 4B. PROCEDURAL GHOST WRAITH RIG ====================
function ProceduralGreyboxBuilder.BuildGhostRig(): Model
    local rig = Instance.new("Model")
    rig.Name = "GhostMonster"

    local root = createPart("HumanoidRootPart", Vector3.new(2, 5, 2), CFrame.new(0, 8, 220), Color3.fromRGB(150, 230, 245), Enum.Material.ForceField, rig, false)
    root.Transparency = 0.55
    rig.PrimaryPart = root

    local head = createPart("Head", Vector3.new(1.6, 1.8, 1.6), CFrame.new(0, 11.2, 220), Color3.fromRGB(190, 245, 255), Enum.Material.ForceField, rig, false)
    head.Transparency = 0.4
    local headWeld = Instance.new("WeldConstraint")
    headWeld.Part0 = root
    headWeld.Part1 = head
    headWeld.Parent = root

    local eyeL = createPart("EyeL", Vector3.new(0.28, 0.28, 0.2), CFrame.new(-0.35, 11.4, 219.2), Color3.fromRGB(120, 255, 255), Enum.Material.Neon, rig, false)
    local eyeR = createPart("EyeR", Vector3.new(0.28, 0.28, 0.2), CFrame.new(0.35, 11.4, 219.2), Color3.fromRGB(120, 255, 255), Enum.Material.Neon, rig, false)
    local wL = Instance.new("WeldConstraint")
    wL.Part0 = head
    wL.Part1 = eyeL
    wL.Parent = head
    local wR = Instance.new("WeldConstraint")
    wR.Part0 = head
    wR.Part1 = eyeR
    wR.Parent = head

    local glow = Instance.new("PointLight")
    glow.Color = Color3.fromRGB(120, 240, 255)
    glow.Brightness = 1.6
    glow.Range = 18
    glow.Parent = root

    local humAudio = Instance.new("Sound")
    humAudio.Name = "WraithHum"
    humAudio.SoundId = GameConfig.SOUNDS.RadioMimic
    humAudio.Volume = 0.5
    humAudio.Looped = true
    humAudio.RollOffMaxDistance = 45
    humAudio.Parent = root
    humAudio:Play()

    rig:SetAttribute("BanishedUntil", 0)
    rig.Parent = Workspace
    return rig
end

-- ==================== 4. PROCEDURAL STALKER MONSTER RIG ====================
function ProceduralGreyboxBuilder.BuildStalkerRig(): Model
    local rig = Instance.new("Model")
    rig.Name = "StalkerMonster"

    local root = createPart("HumanoidRootPart", Vector3.new(2, 2, 1), CFrame.new(0, 5, 0), Color3.fromRGB(15, 15, 18), Enum.Material.SmoothPlastic, rig, false)
    root.Transparency = 1
    rig.PrimaryPart = root

    -- Humanoid setup
    local humanoid = Instance.new("Humanoid")
    humanoid.MaxHealth = 1000000
    humanoid.Health = 1000000
    humanoid.WalkSpeed = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Coop.PatrolSpeedBase
    humanoid.AutoRotate = true
    humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
    humanoid.Parent = rig

    -- Elongated Torso
    local torso = createPart("Torso", Vector3.new(2.4, 4.5, 1.5), CFrame.new(0, 5, 0), Color3.fromRGB(18, 16, 20), Enum.Material.Fabric, rig)
    local rootJoint = Instance.new("Motor6D")
    rootJoint.Name = "RootJoint"
    rootJoint.Part0 = root
    rootJoint.Part1 = torso
    rootJoint.Parent = root

    -- Sunken Skull Head
    local head = createPart("Head", Vector3.new(1.8, 2.2, 1.8), CFrame.new(0, 7.8, 0), Color3.fromRGB(30, 28, 30), Enum.Material.SmoothPlastic, rig)
    local neck = Instance.new("Motor6D")
    neck.Name = "Neck"
    neck.Part0 = torso
    neck.Part1 = head
    neck.C0 = CFrame.new(0, 2.6, 0)
    neck.Parent = torso

    -- Piercing Glowing Amber Eyes
    local eyeL = createPart("EyeL", Vector3.new(0.3, 0.3, 0.2), CFrame.new(-0.4, 8.0, -0.9), Color3.fromRGB(255, 230, 80), Enum.Material.Neon, rig, false)
    local eyeR = createPart("EyeR", Vector3.new(0.3, 0.3, 0.2), CFrame.new(0.4, 8.0, -0.9), Color3.fromRGB(255, 230, 80), Enum.Material.Neon, rig, false)
    local eyeWeldL = Instance.new("WeldConstraint")
    eyeWeldL.Part0 = head
    eyeWeldL.Part1 = eyeL
    eyeWeldL.Parent = head
    local eyeWeldR = Instance.new("WeldConstraint")
    eyeWeldR.Part0 = head
    eyeWeldR.Part1 = eyeR
    eyeWeldR.Parent = head

    local eyeLight = Instance.new("PointLight")
    eyeLight.Color = Color3.fromRGB(255, 200, 50)
    eyeLight.Brightness = 1.8
    eyeLight.Range = 14
    eyeLight.Parent = head

    -- Elongated Arms
    local armL = createPart("LeftArm", Vector3.new(1.0, 5.5, 1.0), CFrame.new(-2.0, 4.0, 0), Color3.fromRGB(15, 15, 18), Enum.Material.SmoothPlastic, rig)
    local shoulderL = Instance.new("Motor6D")
    shoulderL.Name = "LeftShoulder"
    shoulderL.Part0 = torso
    shoulderL.Part1 = armL
    shoulderL.C0 = CFrame.new(-1.6, 1.8, 0)
    shoulderL.Parent = torso

    local armR = createPart("RightArm", Vector3.new(1.0, 5.5, 1.0), CFrame.new(2.0, 4.0, 0), Color3.fromRGB(15, 15, 18), Enum.Material.SmoothPlastic, rig)
    local shoulderR = Instance.new("Motor6D")
    shoulderR.Name = "RightShoulder"
    shoulderR.Part0 = torso
    shoulderR.Part1 = armR
    shoulderR.C0 = CFrame.new(1.6, 1.8, 0)
    shoulderR.Parent = torso

    -- Legs
    local legL = createPart("LeftLeg", Vector3.new(1.1, 4.5, 1.1), CFrame.new(-0.8, 2.0, 0), Color3.fromRGB(14, 14, 16), Enum.Material.Fabric, rig)
    local hipL = Instance.new("Motor6D")
    hipL.Name = "LeftHip"
    hipL.Part0 = torso
    hipL.Part1 = legL
    hipL.C0 = CFrame.new(-0.7, -2.2, 0)
    hipL.Parent = torso

    local legR = createPart("RightLeg", Vector3.new(1.1, 4.5, 1.1), CFrame.new(0.8, 2.0, 0), Color3.fromRGB(14, 14, 16), Enum.Material.Fabric, rig)
    local hipR = Instance.new("Motor6D")
    hipR.Name = "RightHip"
    hipR.Part0 = torso
    hipR.Part1 = legR
    hipR.C0 = CFrame.new(0.7, -2.2, 0)
    hipR.Parent = torso

    -- Audio Emitters
    local soundScreech = Instance.new("Sound")
    soundScreech.Name = "ScreechAudio"
    soundScreech.SoundId = GameConfig.SOUNDS.MonsterScreech
    soundScreech.Volume = 1.0
    soundScreech.RollOffMaxDistance = 80
    soundScreech.Parent = head

    local soundSteps = Instance.new("Sound")
    soundSteps.Name = "StepsAudio"
    soundSteps.SoundId = GameConfig.SOUNDS.MonsterFootsteps
    soundSteps.Volume = 0.8
    soundSteps.Looped = true
    soundSteps.RollOffMaxDistance = 50
    soundSteps.Parent = root

    rig.Parent = Workspace
    return rig
end

-- ==================== ITEM & PREFAB CONSTRUCTORS ====================
function ProceduralGreyboxBuilder.CreateWardrobe(name: string, cframe: CFrame, parent: Instance): Model
    local model = Instance.new("Model")
    model.Name = name
    local frame = createPart("WardrobeFrame", Vector3.new(5, 9, 3.5), cframe, Color3.fromRGB(35, 24, 16), Enum.Material.WoodPlanks, model)
    frame:SetAttribute("IsOccupied", false)
    frame:SetAttribute("OccupantUserId", 0)
    CollectionService:AddTag(frame, GameConfig.TAGS.HidingSpot)
    addPrompt(frame, "Hide", "Wardrobe", "HidingSpot", 9)
    model.Parent = parent
    return model
end

function ProceduralGreyboxBuilder.CreateLoreNote(name: string, cframe: CFrame, text: string, parent: Instance): Part
    local note = createPart(name, Vector3.new(1.5, 0.1, 1.8), cframe, Color3.fromRGB(235, 225, 200), Enum.Material.SmoothPlastic, parent)
    note:SetAttribute("NoteText", text)
    CollectionService:AddTag(note, GameConfig.TAGS.LoreNote)
    addPrompt(note, "Read", "Lore Note", "LoreNote", 9)
    return note
end

function ProceduralGreyboxBuilder.CreateFusePickup(name: string, cframe: CFrame, parent: Instance): Part
    local fuse = createPart(name, Vector3.new(0.8, 1.8, 0.8), cframe, Color3.fromRGB(70, 120, 190), Enum.Material.Glass, parent, false)
    fuse:SetAttribute("ItemType", "Fuse")
    CollectionService:AddTag(fuse, GameConfig.TAGS.FuseItem)
    addPrompt(fuse, "Pick Up", "Fuse", "ItemPickup", 9)
    return fuse
end

function ProceduralGreyboxBuilder.CreateBatteryPickup(name: string, cframe: CFrame, parent: Instance): Part
    local bat = createPart(name, Vector3.new(0.7, 1.4, 0.7), cframe, Color3.fromRGB(220, 160, 40), Enum.Material.Metal, parent, false)
    bat:SetAttribute("ItemType", "Battery")
    CollectionService:AddTag(bat, GameConfig.TAGS.BatteryItem)
    addPrompt(bat, "Pick Up", "Battery", "ItemPickup", 9)
    return bat
end

function ProceduralGreyboxBuilder.CreateDefensePickup(name: string, cframe: CFrame, defenseType: string, parent: Instance): Part
    local item = createPart(name, Vector3.new(1.0, 2.0, 1.0), cframe, Color3.fromRGB(220, 80, 50), Enum.Material.Neon, parent, false)
    item:SetAttribute("DefenseType", defenseType)
    CollectionService:AddTag(item, GameConfig.TAGS.DefenseItem)
    addPrompt(item, "Pick Up", defenseType, "ItemPickup", 9)
    return item
end

function ProceduralGreyboxBuilder.CreateRitualSeal(name: string, cframe: CFrame, parent: Instance): Part
    local seal = createPart(name, Vector3.new(3, 3, 0.5), cframe, Color3.fromRGB(180, 40, 40), Enum.Material.Neon, parent)
    seal:SetAttribute("IsBroken", false)
    CollectionService:AddTag(seal, GameConfig.TAGS.RitualSeal)
    addPrompt(seal, "Break Seal", "Ritual Seal", "RitualSeal", 10)
    return seal
end

return ProceduralGreyboxBuilder

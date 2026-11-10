--!strict
--[[
    ProceduralGreyboxBuilder.luau
    Constructs the entire 100% playable greybox map and rig in Roblox Studio
    without external 3D meshes:
    - Safe House Lobby with Queue Pods & SurfaceGuis
    - Act I (1970s Appalachian Backwoods Estate: Porch, Foyer, Dining Hall, Generator, Upstairs, Cellar Door)
    - Act II (Subterranean Gothic Crypt: Stone Arches, Ritual Chamber, Iron Gate, Escape Altar)
    - Fully articulated procedural Stalker Monster Rig with Humanoid, Torso, Elongated Limbs, Glowing Eyes, and Sound Emitters.
]]

local CollectionService = game:GetService("CollectionService")
local Workspace = game:GetService("Workspace")
local Lighting = game:GetService("Lighting")

local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)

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

-- ==================== 1. SAFE HOUSE LOBBY ====================
function ProceduralGreyboxBuilder.BuildLobby(): Model
    local lobbyModel = Instance.new("Model")
    lobbyModel.Name = "SafeHouseLobby"
    lobbyModel.Parent = Workspace

    -- Floor & Walls (Weathered Warm Wood Cabin)
    local floor = createPart(
        "LobbyFloor",
        Vector3.new(60, 2, 60),
        CFrame.new(0, 0, 0),
        Color3.fromRGB(65, 45, 30),
        Enum.Material.WoodPlanks,
        lobbyModel
    )

    -- Spawn Location
    local spawnLocation = Instance.new("SpawnLocation")
    spawnLocation.Name = "LobbySpawn"
    spawnLocation.Size = Vector3.new(8, 1, 8)
    spawnLocation.CFrame = CFrame.new(0, 1.5, 15)
    spawnLocation.Anchored = true
    spawnLocation.CanCollide = false
    spawnLocation.Transparency = 1
    spawnLocation.Duration = 0
    spawnLocation.Parent = lobbyModel

    -- Walls
    createPart("WallNorth", Vector3.new(60, 16, 2), CFrame.new(0, 9, -30), Color3.fromRGB(80, 55, 35), Enum.Material.Wood, lobbyModel)
    createPart("WallSouth", Vector3.new(60, 16, 2), CFrame.new(0, 9, 30), Color3.fromRGB(80, 55, 35), Enum.Material.Wood, lobbyModel)
    createPart("WallEast", Vector3.new(2, 16, 60), CFrame.new(30, 9, 0), Color3.fromRGB(80, 55, 35), Enum.Material.Wood, lobbyModel)
    createPart("WallWest", Vector3.new(2, 16, 60), CFrame.new(-30, 9, 0), Color3.fromRGB(80, 55, 35), Enum.Material.Wood, lobbyModel)
    createPart("Ceiling", Vector3.new(60, 2, 60), CFrame.new(0, 17, 0), Color3.fromRGB(50, 35, 25), Enum.Material.WoodPlanks, lobbyModel)

    -- Hanging Warm Lantern
    local lantern = createPart("CeilingLantern", Vector3.new(2, 3, 2), CFrame.new(0, 14, 0), Color3.fromRGB(240, 180, 70), Enum.Material.Neon, lobbyModel, false)
    local pointLight = Instance.new("PointLight")
    pointLight.Color = Color3.fromRGB(255, 200, 120)
    pointLight.Brightness = 2.5
    pointLight.Range = 45
    pointLight.Shadows = true
    pointLight.Parent = lantern

    -- Pod 1: Co-op Pod (1-4 Players)
    local coopPod = createPart("CoopQueuePod", Vector3.new(12, 1, 12), CFrame.new(-14, 1.2, -10), Color3.fromRGB(35, 55, 80), Enum.Material.SmoothPlastic, lobbyModel, false)
    local coopBorder = createPart("CoopBorder", Vector3.new(12.4, 0.4, 12.4), CFrame.new(-14, 1.0, -10), Color3.fromRGB(80, 150, 220), Enum.Material.Neon, lobbyModel, false)
    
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

    -- Pod 2: Solo Run Pod
    local soloPod = createPart("SoloQueuePod", Vector3.new(8, 1, 8), CFrame.new(14, 1.2, -10), Color3.fromRGB(70, 30, 30), Enum.Material.SmoothPlastic, lobbyModel, false)
    local soloBorder = createPart("SoloBorder", Vector3.new(8.4, 0.4, 8.4), CFrame.new(14, 1.0, -10), Color3.fromRGB(220, 60, 60), Enum.Material.Neon, lobbyModel, false)
    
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

-- ==================== 2. ACT I: 1970s BACKWOODS ESTATE ====================
function ProceduralGreyboxBuilder.BuildAct1(): Model
    local act1Model = Instance.new("Model")
    act1Model.Name = "Act1_AppalachianEstate"
    act1Model.Parent = Workspace

    local origin = Vector3.new(0, 0, 200)

    -- Exterior Ground & Muddy Forest Floor
    createPart("ForestFloor", Vector3.new(160, 2, 160), CFrame.new(origin + Vector3.new(0, -1, 0)), Color3.fromRGB(35, 30, 22), Enum.Material.Mud, act1Model)

    -- Entrance Porch
    local porchFloor = createPart("PorchFloor", Vector3.new(30, 2, 16), CFrame.new(origin + Vector3.new(0, 0.5, -45)), Color3.fromRGB(55, 40, 28), Enum.Material.WoodPlanks, act1Model)
    createPart("PorchRoof", Vector3.new(32, 1, 18), CFrame.new(origin + Vector3.new(0, 14, -45)), Color3.fromRGB(40, 30, 20), Enum.Material.Wood, act1Model)
    createPart("PorchPillarL", Vector3.new(2, 13, 2), CFrame.new(origin + Vector3.new(-14, 7, -52)), Color3.fromRGB(45, 35, 25), Enum.Material.Wood, act1Model)
    createPart("PorchPillarR", Vector3.new(2, 13, 2), CFrame.new(origin + Vector3.new(14, 7, -52)), Color3.fromRGB(45, 35, 25), Enum.Material.Wood, act1Model)

    -- Main Foyer & Living Hall
    local foyerFloor = createPart("FoyerFloor", Vector3.new(60, 2, 70), CFrame.new(origin + Vector3.new(0, 0.5, 0)), Color3.fromRGB(48, 36, 26), Enum.Material.WoodPlanks, act1Model)
    createPart("FoyerCeiling", Vector3.new(60, 2, 70), CFrame.new(origin + Vector3.new(0, 16, 0)), Color3.fromRGB(40, 30, 20), Enum.Material.WoodPlanks, act1Model)
    
    -- Exterior Walls
    createPart("EstateWallN", Vector3.new(60, 16, 2), CFrame.new(origin + Vector3.new(0, 8.5, -35)), Color3.fromRGB(60, 48, 36), Enum.Material.Wood, act1Model)
    createPart("EstateWallS", Vector3.new(60, 16, 2), CFrame.new(origin + Vector3.new(0, 8.5, 35)), Color3.fromRGB(60, 48, 36), Enum.Material.Wood, act1Model)
    createPart("EstateWallE", Vector3.new(2, 16, 70), CFrame.new(origin + Vector3.new(30, 8.5, 0)), Color3.fromRGB(60, 48, 36), Enum.Material.Wood, act1Model)
    createPart("EstateWallW", Vector3.new(2, 16, 70), CFrame.new(origin + Vector3.new(-30, 8.5, 0)), Color3.fromRGB(60, 48, 36), Enum.Material.Wood, act1Model)

    -- Front Screen Door
    local frontDoor = createPart("FrontDoor", Vector3.new(6, 10, 1), CFrame.new(origin + Vector3.new(0, 5.5, -35)), Color3.fromRGB(40, 25, 18), Enum.Material.Wood, act1Model)
    CollectionService:AddTag(frontDoor, GameConfig.TAGS.Door)

    -- Interior Partition: Dining Hall (West Wing)
    createPart("PartitionDining", Vector3.new(2, 16, 40), CFrame.new(origin + Vector3.new(-10, 8.5, -10)), Color3.fromRGB(50, 40, 30), Enum.Material.Wood, act1Model)
    local banquetTable = createPart("BanquetTable", Vector3.new(8, 3, 24), CFrame.new(origin + Vector3.new(-20, 2.5, -10)), Color3.fromRGB(42, 30, 22), Enum.Material.WoodPlanks, act1Model)

    -- Interior Partition: Generator/Fuse Room (East Wing)
    createPart("PartitionGen", Vector3.new(2, 16, 35), CFrame.new(origin + Vector3.new(12, 8.5, 10)), Color3.fromRGB(50, 40, 30), Enum.Material.Wood, act1Model)
    
    -- Fusebox Breaker Unit
    local fusebox = createPart("FuseboxUnit", Vector3.new(3, 4, 1.5), CFrame.new(origin + Vector3.new(28.5, 6, 12)), Color3.fromRGB(65, 70, 75), Enum.Material.Metal, act1Model)
    fusebox:SetAttribute("FusesInstalled", 0)
    fusebox:SetAttribute("IsPowered", false)
    CollectionService:AddTag(fusebox, GameConfig.TAGS.Fusebox)

    -- Locked Basement/Cellar Door with Heavy Padlock
    local cellarDoor = createPart("CellarDoor", Vector3.new(6, 10, 1.5), CFrame.new(origin + Vector3.new(0, 5.5, 34.5)), Color3.fromRGB(35, 20, 15), Enum.Material.WoodPlanks, act1Model)
    cellarDoor:SetAttribute("IsLocked", true)
    CollectionService:AddTag(cellarDoor, GameConfig.TAGS.Door)

    local padlock = createPart("CellarPadlock", Vector3.new(1.2, 1.6, 0.8), CFrame.new(origin + Vector3.new(1.5, 6, 33.8)), Color3.fromRGB(160, 140, 50), Enum.Material.Metal, act1Model)
    CollectionService:AddTag(padlock, GameConfig.TAGS.Padlock)

    -- Hiding Wardrobes (Interactive tags)
    local wardrobe1 = ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_Foyer", CFrame.new(origin + Vector3.new(-8, 6, 20)), act1Model)
    local wardrobe2 = ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_Dining", CFrame.new(origin + Vector3.new(-26, 6, -26)), act1Model)
    local wardrobe3 = ProceduralGreyboxBuilder.CreateWardrobe("Wardrobe_Upstairs", CFrame.new(origin + Vector3.new(24, 6, -20)), act1Model)

    -- Lore Notes (Dynamic 4-digit code clues)
    ProceduralGreyboxBuilder.CreateLoreNote("Note_Foyer", CFrame.new(origin + Vector3.new(8, 4, -15)), "1974 - Father locked the cellar. The breaker requires heavy 30A fuses to restore current.", act1Model)
    ProceduralGreyboxBuilder.CreateLoreNote("Note_Dining", CFrame.new(origin + Vector3.new(-20, 4.2, -5)), "I etched the first two digits into my bible: [CODE_P1]. Do not make noise when you hear the dragging in the walls.", act1Model)
    ProceduralGreyboxBuilder.CreateLoreNote("Note_Attic", CFrame.new(origin + Vector3.new(22, 4.2, -18)), "The final digits are [CODE_P2]. It hates bright sudden flashes. If it reaches the cellar stairs, pray.", act1Model)

    -- Fuse Item Pickups
    ProceduralGreyboxBuilder.CreateFusePickup("Fuse_1", CFrame.new(origin + Vector3.new(-24, 4.2, 15)), act1Model)
    ProceduralGreyboxBuilder.CreateFusePickup("Fuse_2", CFrame.new(origin + Vector3.new(18, 4.2, -10)), act1Model)
    ProceduralGreyboxBuilder.CreateFusePickup("Fuse_3", CFrame.new(origin + Vector3.new(-15, 4.2, -28)), act1Model)

    -- Battery Pickups
    ProceduralGreyboxBuilder.CreateBatteryPickup("Battery_1", CFrame.new(origin + Vector3.new(5, 4.2, 8)), act1Model)
    ProceduralGreyboxBuilder.CreateBatteryPickup("Battery_2", CFrame.new(origin + Vector3.new(-18, 4.2, 2)), act1Model)

    -- Monster Patrol Waypoints
    local patrolWaypoints = {
        Vector3.new(0, 3, -25),
        Vector3.new(-18, 3, -15),
        Vector3.new(-20, 3, 10),
        Vector3.new(0, 3, 15),
        Vector3.new(20, 3, 15),
        Vector3.new(18, 3, -15),
    }
    for i, pos in ipairs(patrolWaypoints) do
        local node = createPart("PatrolNode_" .. i, Vector3.new(2, 0.5, 2), CFrame.new(origin + pos), Color3.fromRGB(120, 30, 30), Enum.Material.Neon, act1Model, false)
        node.Transparency = 1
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
        local archL = createPart("ArchL_" .. z, Vector3.new(3, 18, 3), CFrame.new(origin + Vector3.new(-20, 9, z)), Color3.fromRGB(45, 45, 52), Enum.Material.Slate, act2Model)
        local archR = createPart("ArchR_" .. z, Vector3.new(3, 18, 3), CFrame.new(origin + Vector3.new(20, 9, z)), Color3.fromRGB(45, 45, 52), Enum.Material.Slate, act2Model)
        createPart("ArchBeam_" .. z, Vector3.new(43, 3, 3), CFrame.new(origin + Vector3.new(0, 18, z)), Color3.fromRGB(45, 45, 52), Enum.Material.Slate, act2Model)
    end

    -- Flickering Oil Brazier
    local brazier = createPart("Brazier", Vector3.new(3, 4, 3), CFrame.new(origin + Vector3.new(0, 2, -30)), Color3.fromRGB(50, 50, 50), Enum.Material.Metal, act2Model)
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

    -- Ritual Seals (Chamber Puzzle)
    ProceduralGreyboxBuilder.CreateRitualSeal("Seal_1", CFrame.new(origin + Vector3.new(-18, 5, 10)), act2Model)
    ProceduralGreyboxBuilder.CreateRitualSeal("Seal_2", CFrame.new(origin + Vector3.new(18, 5, 10)), act2Model)
    ProceduralGreyboxBuilder.CreateRitualSeal("Seal_3", CFrame.new(origin + Vector3.new(-18, 5, -15)), act2Model)
    ProceduralGreyboxBuilder.CreateRitualSeal("Seal_4", CFrame.new(origin + Vector3.new(18, 5, -15)), act2Model)

    -- Stun Flare Pickups (Light Defense Item)
    ProceduralGreyboxBuilder.CreateDefensePickup("Flare_Crypt1", CFrame.new(origin + Vector3.new(0, 3, -10)), "Flare", act2Model)
    ProceduralGreyboxBuilder.CreateDefensePickup("Ward_Crypt2", CFrame.new(origin + Vector3.new(-10, 3, 25)), "OccultWard", act2Model)

    -- Escape Altar
    local altar = createPart("EscapeAltar", Vector3.new(12, 3, 8), CFrame.new(origin + Vector3.new(0, 1.5, 60)), Color3.fromRGB(40, 40, 50), Enum.Material.Slate, act2Model)
    altar:SetAttribute("IsEscapeTrigger", true)

    return act2Model
end

-- ==================== 4. PROCEDURAL STALKER MONSTER RIG ====================
function ProceduralGreyboxBuilder.BuildStalkerRig(): Model
    local rig = Instance.new("Model")
    rig.Name = "StalkerMonster"

    local root = createPart("HumanoidRootPart", Vector3.new(2, 2, 1), CFrame.new(0, 5, 0), Color3.fromRGB(15, 15, 18), Enum.Material.SmoothPlastic, rig, false)
    root.Transparency = 1
    rig.PrimaryPart = root

    -- Humanoid configuration
    local humanoid = Instance.new("Humanoid")
    humanoid.MaxHealth = 1000000
    humanoid.Health = 1000000
    humanoid.WalkSpeed = GameConfig.DIFFICULTY_SCALING.COOP.MonsterPatrolSpeed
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

    -- Sunken Deformed Head
    local head = createPart("Head", Vector3.new(1.8, 2.2, 1.8), CFrame.new(0, 7.8, 0), Color3.fromRGB(30, 28, 30), Enum.Material.SmoothPlastic, rig)
    local neck = Instance.new("Motor6D")
    neck.Name = "Neck"
    neck.Part0 = torso
    neck.Part1 = head
    neck.C0 = CFrame.new(0, 2.6, 0)
    neck.Parent = torso

    -- Glowing Piercing Yellow Eyes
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

    -- Eye PointLight for terrifying red/amber glare in dark corridors
    local eyeLight = Instance.new("PointLight")
    eyeLight.Color = Color3.fromRGB(255, 200, 50)
    eyeLight.Brightness = 1.8
    eyeLight.Range = 14
    eyeLight.Parent = head

    -- Elongated Spindly Arms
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

-- ==================== ITEM & INTERACTIVE PREFAB BUILDERS ====================
function ProceduralGreyboxBuilder.CreateWardrobe(name: string, cframe: CFrame, parent: Instance): Model
    local model = Instance.new("Model")
    model.Name = name
    local frame = createPart("WardrobeFrame", Vector3.new(5, 9, 3.5), cframe, Color3.fromRGB(35, 24, 16), Enum.Material.WoodPlanks, model)
    frame:SetAttribute("IsOccupied", false)
    frame:SetAttribute("OccupantUserId", 0)
    CollectionService:AddTag(frame, GameConfig.TAGS.HidingSpot)
    model.Parent = parent
    return model
end

function ProceduralGreyboxBuilder.CreateLoreNote(name: string, cframe: CFrame, text: string, parent: Instance): Part
    local note = createPart(name, Vector3.new(1.5, 0.1, 1.8), cframe, Color3.fromRGB(235, 225, 200), Enum.Material.SmoothPlastic, parent)
    note:SetAttribute("NoteText", text)
    CollectionService:AddTag(note, GameConfig.TAGS.LoreNote)
    return note
end

function ProceduralGreyboxBuilder.CreateFusePickup(name: string, cframe: CFrame, parent: Instance): Part
    local fuse = createPart(name, Vector3.new(0.8, 1.8, 0.8), cframe, Color3.fromRGB(70, 120, 190), Enum.Material.Glass, parent, false)
    fuse:SetAttribute("ItemType", "Fuse")
    CollectionService:AddTag(fuse, GameConfig.TAGS.FuseItem)
    return fuse
end

function ProceduralGreyboxBuilder.CreateBatteryPickup(name: string, cframe: CFrame, parent: Instance): Part
    local bat = createPart(name, Vector3.new(0.7, 1.4, 0.7), cframe, Color3.fromRGB(220, 160, 40), Enum.Material.Metal, parent, false)
    bat:SetAttribute("ItemType", "Battery")
    CollectionService:AddTag(bat, GameConfig.TAGS.BatteryItem)
    return bat
end

function ProceduralGreyboxBuilder.CreateDefensePickup(name: string, cframe: CFrame, defenseType: string, parent: Instance): Part
    local item = createPart(name, Vector3.new(1.0, 2.0, 1.0), cframe, Color3.fromRGB(220, 80, 50), Enum.Material.Neon, parent, false)
    item:SetAttribute("DefenseType", defenseType)
    CollectionService:AddTag(item, GameConfig.TAGS.DefenseItem)
    return item
end

function ProceduralGreyboxBuilder.CreateRitualSeal(name: string, cframe: CFrame, parent: Instance): Part
    local seal = createPart(name, Vector3.new(3, 3, 0.5), cframe, Color3.fromRGB(180, 40, 40), Enum.Material.Neon, parent)
    seal:SetAttribute("IsBroken", false)
    CollectionService:AddTag(seal, GameConfig.TAGS.RitualSeal)
    return seal
end

return ProceduralGreyboxBuilder

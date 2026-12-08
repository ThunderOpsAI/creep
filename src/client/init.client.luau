--!strict
--[[
    init.client.luau
    Master client bootstrap for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Client Entrypoint (StarterPlayerScripts.Client.init)

    Initializes first-person controller, flashlight, sanity FX, hiding client, HUD, and VHS Loading Screen.
]]

print("==================================================")
print(" CRAWLSPACE: Appalachian Gothic Horror [CLIENT]   ")
print("==================================================")

local LoadingScreen = require(script.LoadingScreen)
local FirstPersonController = require(script.FirstPersonController)
local FlashlightClient = require(script.FlashlightClient)
local HidingClient = require(script.HidingClient)
local SanityAndJumpscareClient = require(script.SanityAndJumpscareClient)
local HorrorHUD = require(script.HorrorHUD)
local AtmosphereController = require(script.Visuals.AtmosphereController)
local ObjectivePanelUI = require(script.UI.ObjectivePanelUI)
local CameraAndAudioFeel = require(script.Feel.CameraAndAudioFeel)

-- Mount VHS Found-Footage Case File Loading Screen
LoadingScreen.Mount()

-- Boot client modules
AtmosphereController.Init()
AtmosphereController.SetAct("Lobby")
HorrorHUD.Init()
ObjectivePanelUI.Init()
CameraAndAudioFeel.Init()
FirstPersonController.Init()
FlashlightClient.Init()
HidingClient.Init()
SanityAndJumpscareClient.Init()

print("[init.client] First-person horror systems online.")
print("  ✓ VHS Found-Footage Loading Screen & Survival Directives")
print("  ✓ First-Person Camera Lock & Head Bobbing")
print("  ✓ Flashlight & Battery Replication")
print("  ✓ Slit Peek Wardrobe Hiding")
print("  ✓ Heartbeat Audio & Sanity Distortion")
print("  ✓ Low-Occlusion Reticle & Horror HUD")
print("==================================================")

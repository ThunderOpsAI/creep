--!strict
--[[
    AtmospherePresets.luau
    Typed Appalachian Gothic lighting, atmosphere, and post-FX presets
    for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Shared Module (ReplicatedStorage.Shared.Art.AtmospherePresets)
]]

export type PresetId =
    | "Lobby"
    | "Act1"
    | "Act2"
    | "Act3"
    | "BloodMoon"
    | "Chase"

export type LightingPreset = {
    ClockTime: number,
    Brightness: number,
    Ambient: Color3,
    OutdoorAmbient: Color3,
    ColorShift_Top: Color3,
    ColorShift_Bottom: Color3,
    FogColor: Color3,
    FogStart: number,
    FogEnd: number,
    EnvironmentDiffuseScale: number,
    EnvironmentSpecularScale: number,
    ExposureCompensation: number,
}

export type AtmospherePreset = {
    Density: number,
    Offset: number,
    Color: Color3,
    Decay: Color3,
    Glare: number,
    Haze: number,
}

export type ColorCorrectionPreset = {
    Brightness: number,
    Contrast: number,
    Saturation: number,
    TintColor: Color3,
}

export type DepthOfFieldPreset = {
    Enabled: boolean,
    FarIntensity: number,
    FocusDistance: number,
    InFocusRadius: number,
    NearIntensity: number,
}

export type BloomPreset = {
    Enabled: boolean,
    Intensity: number,
    Size: number,
    Threshold: number,
}

export type DustMotesPreset = {
    Enabled: boolean,
    Rate: number,
    Color: Color3,
    Size: number,
    Transparency: number,
    Speed: number,
}

export type HuntFXState = {
    Intensity: number,
    FlickerFrequency: number,
    FlickerAmplitude: number,
    SurgeChance: number,
    SurgeBrightnessBoost: number,
    SurgeExposureBoost: number,
    DustRateMultiplier: number,
    SparkRate: number,
    SparkColor: Color3,
}

export type PowerStatePreset = {
    IsBlackout: boolean,
    TransitionDuration: number,
    BrightnessMultiplier: number,
    ExposureOffset: number,
    FogEndMultiplier: number,
    FogColorTint: Color3,
    TintColor: Color3,
    TintBlend: number,
    SaturationOffset: number,
    VignetteBoost: number,
    SurgeDuration: number,
    SurgeBrightnessBoost: number,
    SurgeExposureBoost: number,
}

export type AtmospherePresetBundle = {
    Id: PresetId,
    Lighting: LightingPreset,
    Atmosphere: AtmospherePreset,
    ColorCorrection: ColorCorrectionPreset,
    DepthOfField: DepthOfFieldPreset,
    Bloom: BloomPreset,
    VignetteIntensity: number,
    DustMotes: DustMotesPreset,
}

local AtmospherePresets = {}

AtmospherePresets.Presets = {
    Lobby = {
        Id = "Lobby",
        Lighting = {
            ClockTime = 16.5,
            Brightness = 1.45,
            Ambient = Color3.fromRGB(68, 62, 56),
            OutdoorAmbient = Color3.fromRGB(88, 84, 78),
            ColorShift_Top = Color3.fromRGB(215, 190, 155),
            ColorShift_Bottom = Color3.fromRGB(45, 38, 32),
            FogColor = Color3.fromRGB(95, 88, 82),
            FogStart = 45,
            FogEnd = 220,
            EnvironmentDiffuseScale = 0.65,
            EnvironmentSpecularScale = 0.55,
            ExposureCompensation = 0.05,
        },
        Atmosphere = {
            Density = 0.28,
            Offset = 0.15,
            Color = Color3.fromRGB(150, 142, 134),
            Decay = Color3.fromRGB(95, 82, 72),
            Glare = 0.15,
            Haze = 1.2,
        },
        ColorCorrection = {
            Brightness = 0.0,
            Contrast = 0.08,
            Saturation = -0.15,
            TintColor = Color3.fromRGB(248, 236, 220),
        },
        DepthOfField = {
            Enabled = false,
            FarIntensity = 0.05,
            FocusDistance = 40,
            InFocusRadius = 35,
            NearIntensity = 0.0,
        },
        Bloom = {
            Enabled = true,
            Intensity = 0.35,
            Size = 18,
            Threshold = 1.2,
        },
        VignetteIntensity = 0.18,
        DustMotes = {
            Enabled = true,
            Rate = 10,
            Color = Color3.fromRGB(235, 210, 170),
            Size = 0.14,
            Transparency = 0.68,
            Speed = 0.35,
        },
    },

    Act1 = {
        Id = "Act1",
        Lighting = {
            ClockTime = 0.0,
            Brightness = 0.08,
            Ambient = Color3.fromRGB(14, 16, 20),
            OutdoorAmbient = Color3.fromRGB(9, 11, 16),
            ColorShift_Top = Color3.fromRGB(40, 48, 64),
            ColorShift_Bottom = Color3.fromRGB(12, 10, 8),
            FogColor = Color3.fromRGB(11, 13, 18),
            FogStart = 12,
            FogEnd = 74,
            EnvironmentDiffuseScale = 0.25,
            EnvironmentSpecularScale = 0.2,
            ExposureCompensation = -0.15,
        },
        Atmosphere = {
            Density = 0.56,
            Offset = 0.08,
            Color = Color3.fromRGB(22, 26, 34),
            Decay = Color3.fromRGB(14, 16, 20),
            Glare = 0.0,
            Haze = 2.4,
        },
        ColorCorrection = {
            Brightness = -0.05,
            Contrast = 0.22,
            Saturation = -0.35,
            TintColor = Color3.fromRGB(235, 220, 190),
        },
        DepthOfField = {
            Enabled = true,
            FarIntensity = 0.14,
            FocusDistance = 24,
            InFocusRadius = 22,
            NearIntensity = 0.0,
        },
        Bloom = {
            Enabled = true,
            Intensity = 0.55,
            Size = 22,
            Threshold = 1.05,
        },
        VignetteIntensity = 0.34,
        DustMotes = {
            Enabled = true,
            Rate = 18,
            Color = Color3.fromRGB(205, 195, 175),
            Size = 0.16,
            Transparency = 0.62,
            Speed = 0.45,
        },
    },

    Act2 = {
        Id = "Act2",
        Lighting = {
            ClockTime = 0.0,
            Brightness = 0.03,
            Ambient = Color3.fromRGB(9, 10, 16),
            OutdoorAmbient = Color3.fromRGB(5, 6, 12),
            ColorShift_Top = Color3.fromRGB(28, 36, 58),
            ColorShift_Bottom = Color3.fromRGB(8, 8, 12),
            FogColor = Color3.fromRGB(7, 8, 14),
            FogStart = 6,
            FogEnd = 56,
            EnvironmentDiffuseScale = 0.18,
            EnvironmentSpecularScale = 0.22,
            ExposureCompensation = -0.25,
        },
        Atmosphere = {
            Density = 0.68,
            Offset = 0.04,
            Color = Color3.fromRGB(16, 18, 28),
            Decay = Color3.fromRGB(10, 12, 20),
            Glare = 0.0,
            Haze = 3.0,
        },
        ColorCorrection = {
            Brightness = -0.08,
            Contrast = 0.34,
            Saturation = -0.52,
            TintColor = Color3.fromRGB(182, 198, 232),
        },
        DepthOfField = {
            Enabled = true,
            FarIntensity = 0.22,
            FocusDistance = 18,
            InFocusRadius = 18,
            NearIntensity = 0.0,
        },
        Bloom = {
            Enabled = true,
            Intensity = 0.72,
            Size = 26,
            Threshold = 0.95,
        },
        VignetteIntensity = 0.44,
        DustMotes = {
            Enabled = true,
            Rate = 24,
            Color = Color3.fromRGB(165, 180, 210),
            Size = 0.18,
            Transparency = 0.58,
            Speed = 0.3,
        },
    },

    Act3 = {
        Id = "Act3",
        Lighting = {
            ClockTime = 0.0,
            Brightness = 0.02,
            Ambient = Color3.fromRGB(12, 9, 8),
            OutdoorAmbient = Color3.fromRGB(6, 5, 5),
            ColorShift_Top = Color3.fromRGB(42, 26, 20),
            ColorShift_Bottom = Color3.fromRGB(10, 6, 5),
            FogColor = Color3.fromRGB(9, 7, 7),
            FogStart = 4,
            FogEnd = 48,
            EnvironmentDiffuseScale = 0.15,
            EnvironmentSpecularScale = 0.18,
            ExposureCompensation = -0.3,
        },
        Atmosphere = {
            Density = 0.74,
            Offset = 0.02,
            Color = Color3.fromRGB(22, 15, 13),
            Decay = Color3.fromRGB(14, 9, 8),
            Glare = 0.0,
            Haze = 3.5,
        },
        ColorCorrection = {
            Brightness = -0.1,
            Contrast = 0.38,
            Saturation = -0.45,
            TintColor = Color3.fromRGB(220, 170, 140),
        },
        DepthOfField = {
            Enabled = true,
            FarIntensity = 0.28,
            FocusDistance = 16,
            InFocusRadius = 15,
            NearIntensity = 0.0,
        },
        Bloom = {
            Enabled = true,
            Intensity = 0.78,
            Size = 28,
            Threshold = 0.92,
        },
        VignetteIntensity = 0.50,
        DustMotes = {
            Enabled = true,
            Rate = 28,
            Color = Color3.fromRGB(190, 155, 130),
            Size = 0.2,
            Transparency = 0.55,
            Speed = 0.55,
        },
    },

    BloodMoon = {
        Id = "BloodMoon",
        Lighting = {
            ClockTime = 0.0,
            Brightness = 0.12,
            Ambient = Color3.fromRGB(28, 10, 12),
            OutdoorAmbient = Color3.fromRGB(22, 6, 8),
            ColorShift_Top = Color3.fromRGB(110, 22, 24),
            ColorShift_Bottom = Color3.fromRGB(24, 6, 8),
            FogColor = Color3.fromRGB(26, 7, 9),
            FogStart = 6,
            FogEnd = 52,
            EnvironmentDiffuseScale = 0.22,
            EnvironmentSpecularScale = 0.25,
            ExposureCompensation = -0.18,
        },
        Atmosphere = {
            Density = 0.7,
            Offset = 0.05,
            Color = Color3.fromRGB(68, 16, 18),
            Decay = Color3.fromRGB(36, 8, 10),
            Glare = 0.1,
            Haze = 3.2,
        },
        ColorCorrection = {
            Brightness = -0.07,
            Contrast = 0.42,
            Saturation = -0.22,
            TintColor = Color3.fromRGB(245, 155, 155),
        },
        DepthOfField = {
            Enabled = true,
            FarIntensity = 0.26,
            FocusDistance = 16,
            InFocusRadius = 16,
            NearIntensity = 0.04,
        },
        Bloom = {
            Enabled = true,
            Intensity = 1.05,
            Size = 34,
            Threshold = 0.85,
        },
        VignetteIntensity = 0.65,
        DustMotes = {
            Enabled = true,
            Rate = 32,
            Color = Color3.fromRGB(220, 95, 95),
            Size = 0.2,
            Transparency = 0.52,
            Speed = 0.9,
        },
    },

    Chase = {
        Id = "Chase",
        Lighting = {
            ClockTime = 0.0,
            Brightness = 0.06,
            Ambient = Color3.fromRGB(20, 10, 12),
            OutdoorAmbient = Color3.fromRGB(14, 6, 8),
            ColorShift_Top = Color3.fromRGB(80, 24, 24),
            ColorShift_Bottom = Color3.fromRGB(16, 6, 6),
            FogColor = Color3.fromRGB(18, 8, 10),
            FogStart = 4,
            FogEnd = 42,
            EnvironmentDiffuseScale = 0.18,
            EnvironmentSpecularScale = 0.2,
            ExposureCompensation = -0.22,
        },
        Atmosphere = {
            Density = 0.76,
            Offset = 0.02,
            Color = Color3.fromRGB(48, 16, 18),
            Decay = Color3.fromRGB(22, 8, 10),
            Glare = 0.05,
            Haze = 3.6,
        },
        ColorCorrection = {
            Brightness = -0.09,
            Contrast = 0.46,
            Saturation = -0.35,
            TintColor = Color3.fromRGB(238, 168, 162),
        },
        DepthOfField = {
            Enabled = true,
            FarIntensity = 0.32,
            FocusDistance = 14,
            InFocusRadius = 14,
            NearIntensity = 0.06,
        },
        Bloom = {
            Enabled = true,
            Intensity = 1.15,
            Size = 36,
            Threshold = 0.82,
        },
        VignetteIntensity = 0.75,
        DustMotes = {
            Enabled = true,
            Rate = 36,
            Color = Color3.fromRGB(225, 145, 135),
            Size = 0.22,
            Transparency = 0.5,
            Speed = 1.25,
        },
    },
} :: { [PresetId]: AtmospherePresetBundle }

local ALIAS_MAP: { [string]: PresetId } = {
    Lobby = "Lobby",
    SafeHouseLobby = "Lobby",
    Act1 = "Act1",
    Act1_Appalachian = "Act1",
    Act1_AppalachianEstate = "Act1",
    Estate = "Act1",
    Act2 = "Act2",
    Act2_Gothic = "Act2",
    Act2_GothicCrypt = "Act2",
    Crypt = "Act2",
    Act3 = "Act3",
    Act3_AbyssalMine = "Act3",
    Mine = "Act3",
    BloodMoon = "BloodMoon",
    Chase = "Chase",
    Victory = "Lobby",
}

function AtmospherePresets.ResolveId(actOrStateName: string): PresetId
    return ALIAS_MAP[actOrStateName] or "Act1"
end

function AtmospherePresets.Get(actOrStateName: string): AtmospherePresetBundle
    local resolvedId = AtmospherePresets.ResolveId(actOrStateName)
    return AtmospherePresets.Presets[resolvedId]
end

function AtmospherePresets.GetHuntFX(huntIntensity: number): HuntFXState
    local intensity = math.clamp(huntIntensity, 0, 1)
    return {
        Intensity = intensity,
        FlickerFrequency = 4.0 + intensity * 18.0,
        FlickerAmplitude = 0.04 + intensity * 0.28,
        SurgeChance = intensity * 0.14,
        SurgeBrightnessBoost = 0.12 + intensity * 0.55,
        SurgeExposureBoost = 0.08 + intensity * 0.35,
        DustRateMultiplier = 1.0 + intensity * 1.6,
        SparkRate = if intensity > 0.15 then math.floor(4 + intensity * 26) else 0,
        SparkColor = Color3.fromRGB(255, math.floor(175 - intensity * 65), math.floor(95 - intensity * 55)),
    }
end

AtmospherePresets.PowerStates = {
    Blackout = {
        IsBlackout = true,
        TransitionDuration = 0.45,
        BrightnessMultiplier = 0.14,
        ExposureOffset = -0.85,
        FogEndMultiplier = 0.42,
        FogColorTint = Color3.fromRGB(10, 12, 18),
        TintColor = Color3.fromRGB(130, 145, 175),
        TintBlend = 0.55,
        SaturationOffset = -0.35,
        VignetteBoost = 0.28,
        SurgeDuration = 0.65,
        SurgeBrightnessBoost = -0.08,
        SurgeExposureBoost = -0.15,
    },
    Restored = {
        IsBlackout = false,
        TransitionDuration = 1.1,
        BrightnessMultiplier = 1.0,
        ExposureOffset = 0.0,
        FogEndMultiplier = 1.0,
        FogColorTint = Color3.fromRGB(255, 232, 195),
        TintColor = Color3.fromRGB(255, 238, 210),
        TintBlend = 0.0,
        SaturationOffset = 0.0,
        VignetteBoost = 0.0,
        SurgeDuration = 0.85,
        SurgeBrightnessBoost = 0.35,
        SurgeExposureBoost = 0.25,
    },
} :: { Blackout: PowerStatePreset, Restored: PowerStatePreset }

function AtmospherePresets.GetPowerState(isBlackout: boolean): PowerStatePreset
    if isBlackout then
        return AtmospherePresets.PowerStates.Blackout
    end
    return AtmospherePresets.PowerStates.Restored
end

return AtmospherePresets

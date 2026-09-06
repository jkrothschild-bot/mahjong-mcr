export interface GameConfig {
  variant: 'mcr'
  rules?: 'mcr' | 'practice'
  assistance: 'learning' | 'none'
  mode: 'solo'
}

export interface AssistanceCapabilities {
  showStrategyCoach: boolean
  showTileCounts: boolean
  showScoringHelp: boolean
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  variant: 'mcr',
  rules: 'mcr',
  assistance: 'learning',
  mode: 'solo',
}

export const ASSISTANCE_CAPABILITIES: Record<GameConfig['assistance'], AssistanceCapabilities> = {
  learning: {
    showStrategyCoach: true,
    showTileCounts: true,
    showScoringHelp: true,
  },
  none: {
    showStrategyCoach: false,
    showTileCounts: false,
    // The encyclopedia is a player-opened rules reference, not strategic
    // assistance for the current hand. Keep it available without Hint.
    showScoringHelp: true,
  },
}

export function capabilitiesFor(config: GameConfig): AssistanceCapabilities {
  return ASSISTANCE_CAPABILITIES[config.assistance]
}

export function isGameConfig(value: unknown): value is GameConfig {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<GameConfig>
  return candidate.variant === 'mcr' && (candidate.rules === undefined || candidate.rules === 'mcr' || candidate.rules === 'practice') && candidate.mode === 'solo' && (candidate.assistance === 'learning' || candidate.assistance === 'none')
}

export function rulesModeFor(config: GameConfig): 'mcr' | 'practice' {
  return config.rules ?? 'mcr'
}

export function assistanceLabel(assistance: GameConfig['assistance']): string {
  return assistance === 'learning' ? 'Learning Mode' : 'Play Without Help'
}

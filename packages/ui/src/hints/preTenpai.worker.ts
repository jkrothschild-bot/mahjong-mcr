import { analyzePreTenpai, type GameState, type Seat } from '@mahjong-mcr/engine'

self.onmessage = (event: MessageEvent<{ state: GameState; forSeat: Seat }>) => {
  try {
    const result = analyzePreTenpai(event.data.state, event.data.forSeat)
    self.postMessage({ result })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
}

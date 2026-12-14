import weights from './occupancy-weights.json' with { type: 'json' }

export const CONFIRM_DWELL = 6
export type Occupancy = 'clear' | 'occupied' | 'unknown'
export type WheelLoads = [number, number, number, number]

export function measureWheelLoads(position: number, axles: ReadonlyArray<readonly [number, number]>): WheelLoads {
  const loads: WheelLoads = [0, 0, 0, 0]
  for (const [axle, mass] of axles) {
    for (let station = 0; station < 2; station++) {
      const distance = Math.abs(position + axle - (station === 0 ? -1.3 : 1.3))
      const coverage = Math.max(0, Math.min(1, (0.64 - distance) / 0.32))
      loads[station * 2] += Math.round(mass * 0.51 * coverage)
      loads[station * 2 + 1] += Math.round(mass * 0.49 * coverage)
    }
  }
  return loads
}

// This model was trained on simulated measurements, including optical dropouts.
export function classifyOccupancy(lidar: boolean | null, loads: readonly number[]): Occupancy {
  const [bias, hit, clear, peak] = weights.coefficients
  const peakLoad = Math.min(1, Math.max(0, ...loads) / 300)
  const score = 1 / (1 + Math.exp(-(bias + hit * Number(lidar === true) + clear * Number(lidar === false) + peak * peakLoad)))
  if (score >= weights.thresholds.occupied) return 'occupied'
  if (score <= weights.thresholds.clear) return 'clear'
  return 'unknown'
}

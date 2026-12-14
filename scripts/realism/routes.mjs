// Fixed control tapes for the shipped Kestrel and Cobalt seed. Each turn
// is an ordinary input followed by fixed ticks. No state/score injection,
// skipped rings, teleportation or camera-dependent controller.
export const routes = {
  navigation: [[800, 0, 0]],
  race: [
    [476, 0, 0],
    [1510, -0.05165, 0],
    [204, -0.14789, -0.38084],
    [1360, -0.14789, 0],
    [204, -0.04921, -0.05429],
    [1394, -0.04921, 0],
    [204, 0.11458, -0.0266],
    [1674, 0.11458, 0],
    [204, 0.25337, -0.58032],
    [1805, 0.25337, 0],
  ],
  explore: [
    [210, -0.2218, -0.8],
    [2523, -0.2218, 0],
    [422, -0.0007, 0.8],
    [1505, -0.0007, 0],
    [459, 0.02184, 0.8],
    [443, 0.02184, 0],
  ],
  landing: [
    [2220, 0.75, 0, 1],
    [2460, -0.15, 0, 0.25],
    [2400, 0, 0, 0, 1],
  ],
}
export const inputs = ([ticks, pitch, yaw, throttle, brake]) => ({
  ticks,
  value: {
    pitch,
    yaw,
    ...(throttle === undefined ? {} : { throttle }),
    ...(brake === undefined ? {} : { brake }),
  },
})

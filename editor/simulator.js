import { simulate } from './shared/rules.js'
self.onmessage = ({ data: { d, b, n } }) => {
  try {
    self.postMessage(simulate(d, b, n))
  } catch (e) {
    self.postMessage({ error: e.message })
  }
}

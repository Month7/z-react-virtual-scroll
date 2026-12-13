import { Listy } from './components/Listy'
import { unknownRows } from './data'

function App() {
  return (
    <Listy height={300} rows={unknownRows} guessHeight={40} />
  )
}

export default App

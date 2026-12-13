import { Listy } from './components/Listy'
import { ROW_HEIGHT, fixedRows } from './data'

function App() {
  return (
    // 定高：换成 <Listy height={300} rows={unknownRows} estimateHeight={40} /> 即为不定高
    <Listy height={300} rows={fixedRows} rowHeight={ROW_HEIGHT} />
  )
}

export default App

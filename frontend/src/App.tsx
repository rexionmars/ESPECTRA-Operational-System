import {StoreProvider, useStore} from './lib/store'
import {Shell} from './components/Shell'
import {Operacao} from './screens/Operacao'
import {Inspecao} from './screens/Inspecao'
import {Certificados} from './screens/Certificados'
import {Historico} from './screens/Historico'
import {Sistema} from './screens/Sistema'

function Router() {
  const {route, snap} = useStore()
  if (!snap) return <div className="boot mono">CONECTANDO À ESTAÇÃO…</div>
  switch (route) {
    case 'inspecao': return <Inspecao/>
    case 'certificados': return <Certificados/>
    case 'historico': return <Historico/>
    case 'sistema': return <Sistema/>
    default: return <Operacao/>
  }
}

export default function App() {
  return (
    <StoreProvider>
      <Shell>
        <Router/>
      </Shell>
    </StoreProvider>
  )
}

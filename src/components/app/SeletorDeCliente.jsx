import { Buildings, Plus } from '@phosphor-icons/react'
import { Button, Select } from '../ui'
import { cn } from '../../lib/cn'

const NOVO = '__novo'

/**
 * SeletorDeCliente — escolhe de qual cliente (conta do Zernio) o app mostra os
 * dados. A última opção leva ao cadastro de um cliente novo.
 */
export function SeletorDeCliente({ estado, aoTrocar, aoCadastrar, className }) {
  const clientes = estado.clientes || []

  if (clientes.length === 0) {
    return (
      <div className={className}>
        <Button variant="secondary" size="sm" icon={<Plus size={13} weight="bold" />} onClick={aoCadastrar}>Cadastrar cliente</Button>
      </div>
    )
  }

  return (
    <div className={cn('w-full max-w-64', className)}>
      <label className="flex items-center gap-2">
        <Buildings size={18} className="shrink-0 text-mute" aria-hidden="true" />
        <span className="sr-only">Cliente</span>
        <Select
          value={estado.clienteAtivo || ''}
          onChange={(e) => (e.target.value === NOVO ? aoCadastrar() : aoTrocar(e.target.value))}
        >
          {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          <option value={NOVO}>+ Novo cliente</option>
        </Select>
      </label>
    </div>
  )
}

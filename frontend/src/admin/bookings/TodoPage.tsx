import type { AdminBooking } from '../../lib/api.ts'
import { PageHead } from '../components/PageHead.tsx'
import { BookingList } from './BookingList.tsx'
import { Reminder } from './Reminder.tsx'

export type Todo = { pending: AdminBooking[]; reminders: AdminBooking[] }

export function TodoPage({ todo, reload }: { todo: Todo; reload: () => void }) {
  const left = todo.reminders.filter((b) => !b.reminded).length
  return (
    <>
      <PageHead title="À faire" text="Les demandes qui attendent votre réponse, et les clientes à prévenir." />
      <div className="todo">
        <section>
          <h2>Demandes à traiter{todo.pending.length > 0 && <span className="count">{todo.pending.length}</span>}</h2>
          {todo.pending.length === 0 && <p className="empty">Aucune demande en attente. Les nouvelles s’affichent ici toutes seules.</p>}
          <BookingList list={todo.pending} reload={reload} />
        </section>
        <section>
          <h2>Rappels à envoyer{left > 0 && <span className="count">{left}</span>}</h2>
          {todo.reminders.length === 0
            ? <p className="empty">Aucun rendez-vous confirmé d’ici demain soir.</p>
            : <ul className="panel rows">{todo.reminders.map((b) => <Reminder key={b.id} b={b} reload={reload} />)}</ul>}
        </section>
      </div>
    </>
  )
}

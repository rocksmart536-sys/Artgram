import TopBar from '../components/TopBar'
// Notifications pas encore branchées : plus de notifications fictives.
export default function Notifications() {
  return (
    <>
      <TopBar title="Notifications" back />
      <div className="empty big"><h2>Rien de nouveau</h2><p>Vos notifications apparaîtront ici.</p></div>
    </>
  )
}

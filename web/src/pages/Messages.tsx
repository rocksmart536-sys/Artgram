import TopBar from '../components/TopBar'
// Messagerie pas encore branchée : plus de conversations fictives.
export default function Messages() {
  return (
    <>
      <TopBar title="Discussions" back />
      <div className="empty big"><h2>Bientôt disponible</h2><p>La messagerie entre artistes arrive prochainement.</p></div>
    </>
  )
}

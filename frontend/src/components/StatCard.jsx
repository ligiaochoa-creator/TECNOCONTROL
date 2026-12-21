
function StatCard({ title, value, color }) {
  return (
    <article className="card">
      <p>{title}</p>
      <h2 className={color}>{value}</h2>
    </article>
  )
}

export default StatCard

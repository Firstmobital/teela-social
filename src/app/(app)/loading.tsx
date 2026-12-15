export default function Loading() {
  return (
    <div aria-busy="true" aria-label="loading">
      <div className="skel" style={{ height: 56, width: 280, marginBottom: 16 }} />
      <div className="skel" style={{ height: 68, marginBottom: 16 }} />
      <div className="kpis">{[0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ height: 128 }} />)}</div>
      <div className="skel" style={{ height: 260 }} />
    </div>
  );
}

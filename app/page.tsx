import Link from "next/link";

export default function Home() {
  return <main className="shell">
    <div className="container">
      <nav className="nav"><Link className="logo" href="/">RATE<span>MY</span>PIC.</Link><div className="actions"><Link className="btn btn-soft" href="/login">Log in</Link><Link className="btn btn-primary" href="/signup">Create account ↗</Link></div></nav>
      <section className="hero">
        <span className="eyebrow">YOUR PHOTO. YOUR SCORE.</span>
        <h1>Post your pic.<br/><span className="gradient">Let them rate it.</span></h1>
        <p className="muted">Share one simple link with your friends and followers. Get rated from 1 to 10, track your score, and see who voted.</p>
        <div className="actions"><Link className="btn btn-primary" href="/signup">Get your rating link ↗</Link><Link className="btn btn-soft" href="/explore">Explore pictures</Link></div>
      </section>
      <section className="section">
        <h2 className="section-title">Everything you need. Nothing complicated.</h2><p className="muted">A simple first version, ready to grow with your ideas.</p>
        <div className="cards">
          <article className="card"><div className="iconbox">↗</div><h3>One-tap sharing</h3><p className="muted">Get a personal link and share it on WhatsApp, Instagram, Facebook or anywhere.</p></article>
          <article className="card"><div className="iconbox">★</div><h3>Ratings from 1–10</h3><p className="muted">Registered members rate each photo. Your average score updates automatically.</p></article>
          <article className="card"><div className="iconbox">♙</div><h3>Know your voters</h3><p className="muted">See who rated you, the score they gave, and when they voted.</p></article>
        </div>
      </section>
      <footer className="footer">RATE MY PIC · Share your picture. See your score.</footer>
    </div>
  </main>;
}
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner container-xxl">
        <div className="footer-brand">
          <Link className="footer-brand-link" to="/" aria-label="ZELIT home">
            <img src="/zelit-logo.jpeg" alt="" />
            <span>ZELIT</span>
          </Link>
        </div>
        <div className="footer-meta">
          <span>© 2026 Zelit. All rights reserved.</span>
          <span>Created and presented by Zelit.</span>
        </div>
      </div>
    </footer>
  );
}

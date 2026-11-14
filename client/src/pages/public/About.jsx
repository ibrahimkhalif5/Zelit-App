import { ArrowUpRight, Disc3, ListMusic, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import Card from '../../components/common/Card';
import PageHeader from '../../components/common/PageHeader';

const projectSections = [
  {
    icon: <Radio size={20} />,
    title: 'Explore real chart data',
    description: 'Browse the Apple Music US Top Songs feed and search catalog records from the iTunes Search API.',
  },
  {
    icon: <Disc3 size={20} />,
    title: 'Discover music details',
    description: 'View track and artist metadata supplied by Apple, with direct links back to the provider catalog.',
  },
  {
    icon: <ListMusic size={20} />,
    title: 'Build a personal library',
    description: 'Signed-in users can create playlists and save catalog tracks to their own library.',
  },
];

export default function About() {
  return (
    <main className="public-page container-xxl">
      <PageHeader
        title="About ZELIT"
        subtitle="A music-discovery application built as an academic MERN project."
      />

      <Card className="about-intro-card">
        <span className="about-eyebrow">The project</span>
        <h2>Discover music, understand the source, make it your own.</h2>
        <p>
          ZELIT brings live chart and catalog metadata into one place, then lets registered listeners
          organize selected tracks into playlists. Music information and artwork are provided by Apple’s
          public chart and iTunes Search services; ZELIT does not own or host the catalog recordings.
        </p>
        <p className="provider-note">
          Playback and previews depend on provider availability and applicable provider terms. Track
          detail pages link to Apple Music when a provider URL is available.
        </p>
        <Link className="btn btn-primary sonix-btn about-explore-link" to="/explore">
          Explore music <ArrowUpRight size={17} />
        </Link>
      </Card>

      <div className="row g-3 g-xl-4 about-feature-grid">
        {projectSections.map((section) => (
          <div className="col-md-4" key={section.title}>
            <Card className="about-feature-card">
              <div className="about-feature-icon" aria-hidden="true">{section.icon}</div>
              <h3>{section.title}</h3>
              <p>{section.description}</p>
            </Card>
          </div>
        ))}
      </div>
    </main>
  );
}

import { ArrowUpRight, BadgeCheck, FileText } from 'lucide-react';
import { certificates } from '../data/certificates';
import SectionHeading from '../components/SectionHeading';
import { asset } from '../lib/assets';

export default function Certificates() {
  return (
    <section id="certificates" className="section certs" aria-labelledby="certs-title">
      <div className="wrap">
        <SectionHeading id="certs-title" lines={['Certificates', 'and achievements.']} />

        {certificates.length === 0 ? (
          <div className="state state--empty">
            <BadgeCheck size={28} aria-hidden="true" />
            <p>No certificates added yet. Earned certificates will be listed here, with links to the originals.</p>
          </div>
        ) : (
          <ul className="cert-grid">
            {certificates.map((c) => {
              const preview = c.preview ?? (c.type === 'image' ? c.file : undefined);

              return (
                <li key={c.id} className="cert">
                  <a
                    className="cert__preview cert__preview-link"
                    href={asset(c.file)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${c.title} certificate`}
                  >
                    {preview ? (
                      <img src={asset(preview)} alt={`Certificate preview: ${c.title}`} loading="lazy" />
                    ) : (
                      <span className="cert__pdf">
                        <FileText size={34} aria-hidden="true" />
                        PDF certificate
                      </span>
                    )}
                    <span className="cert__preview-hint">OPEN CERTIFICATE ↗</span>
                  </a>

                  <h3>{c.title}</h3>
                  <p className="cert__meta">{[c.issuer, c.date].filter(Boolean).join(' · ')}</p>

                  <p className="cert__learning">
                    <strong>What I learned</strong>
                    {c.learning}
                  </p>

                  {c.credentialId && (
                    <p className="cert__id">Certificate code: <code>{c.credentialId}</code></p>
                  )}

                  <div className="cert__links">
                    <a className="btn btn--ghost" href={asset(c.file)} target="_blank" rel="noreferrer">
                      View certificate <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

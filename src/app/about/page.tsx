import Link from "next/link";
import { TIERS } from "@/lib/reputation";
import { TierBadge } from "@/components/TierBadge";

export const metadata = { title: "Por qué existe — Umbral" };

export default function AboutPage() {
  return (
    <div className="space-y-4">
      <section className="panel p-6">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#a49db8]">
          Proyecto experimental
        </p>
        <h1 className="mt-2 text-2xl font-extrabold leading-tight text-[#3b3550]">
          Reputación nacida de experiencias reales
        </h1>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#6b6480]">
          <p>
            Umbral parte de situaciones cotidianas: compras, servicios y colaboraciones. Después de
            una interacción, las personas involucradas pueden calificarse mutuamente y construir
            una reputación visible para la comunidad.
          </p>
          <p>
            La idea toma inspiración de <em>Nosedive</em>, de <em>Black Mirror</em>, para preguntar
            qué ocurre cuando convertimos la confianza social en una cifra. El perfil también deja
            espacio para publicaciones: la reputación no reemplaza la voz de cada persona.
          </p>
          <p>
            El código y la fórmula son abiertos para que la comunidad pueda cuestionar cómo se
            calcula esa cifra. Las calificaciones de publicaciones se mantienen separadas de la
            reputación de las interacciones.
          </p>
        </div>
      </section>

      <section className="panel p-6">
        <h2 className="text-sm font-extrabold text-[#3b3550]">La escalera</h2>
        <p className="mt-1 text-xs text-[#a49db8]">
          Los niveles muestran cómo una cifra puede convertirse en una barrera: una tensión del
          experimento, no el propósito de la reputación.
        </p>
        <div className="mt-4 space-y-2">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className="flex items-center justify-between gap-3 rounded-2xl bg-[#faf7fb] px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <TierBadge name={tier.name} label={tier.label} size="sm" />
                <span className="text-xs text-[#6b6480]">{tier.blurb}</span>
              </div>
              <span className="shrink-0 text-xs font-extrabold text-[#3b3550]">
                {tier.minScore.toFixed(1)}+
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel p-6">
        <h2 className="text-sm font-extrabold text-[#3b3550]">Dos números, no uno</h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-[#6b6480]">
          <p>
            <strong className="text-[#3b3550]">Reputación</strong> viene solo de interacciones
            registradas con un código de un solo uso. Las personas se califican de 1 a 5; el peso
            depende de quién califique y disminuye con el tiempo.
          </p>
          <p>
            <strong className="text-[#3b3550]">Aura de contenido</strong> es lo que la gente opina
            de tus publicaciones. Se muestra aparte y no sube tu reputación, porque un feed que se
            puede inflar con likes destruiría el sistema entero.
          </p>
        </div>
      </section>

      <div className="flex gap-2 pb-2">
        <Link href="/" className="btn-primary flex-1 px-5 py-3 text-center text-sm">
          Ver el feed
        </Link>
        <a
          href="https://github.com/carlo99aries-spec/umbral"
          target="_blank"
          rel="noreferrer"
          className="btn-ghost flex-1 px-5 py-3 text-center text-sm"
        >
          Código fuente
        </a>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import roadmap from "@/content/roadmap.json";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";

const STORAGE_KEY = "ageri-trilha-observabilidade-v1";

const toneBar: Record<string, string> = {
  rose: "bg-[#f0605d]",
  orange: "bg-[#fb923c]",
  amber: "bg-[#fbbf24]",
  green: "bg-[#3ecf8e]",
  blue: "bg-[#4da3ff]",
  violet: "bg-[#c4b5fd]",
};

type CheckMap = Record<string, boolean>;

const listeners = new Set<() => void>();

function emitChecks() {
  listeners.forEach((listener) => listener());
}

function subscribeChecks(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readChecks() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "{}";
  } catch {
    return "{}";
  }
}

function writeChecks(next: CheckMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return;
  }
  emitChecks();
}

function parseChecks(raw: string): CheckMap {
  try {
    const parsed = JSON.parse(raw) as CheckMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function checkId(blockId: string, index: number) {
  return `${blockId}:${index}`;
}

function Rich({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, index) =>
    part.startsWith("`") && part.endsWith("`") ? (
      <code
        key={index}
        className="rounded bg-black/30 px-1 py-0.5 font-mono text-[0.84em] text-[#dbeafe] print:bg-slate-100 print:text-[#0b1733]"
      >
        {part.slice(1, -1)}
      </code>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

function samplesOf(
  block: (typeof roadmap.blocks)[number],
): { label: string; code: string }[] {
  if ("samples" in block && block.samples) return [...block.samples];
  return [];
}

function laterOf(block: (typeof roadmap.blocks)[number]): string[] {
  if ("later" in block && block.later) return [...block.later];
  return [];
}

export function RoadmapApp() {
  const checks = useMemo(
    () =>
      roadmap.blocks.flatMap((block) =>
        block.done.map((text, index) => ({
          id: checkId(block.id, index),
          text,
          blockId: block.id,
        })),
      ),
    [],
  );
  const rawChecks = useSyncExternalStore(subscribeChecks, readChecks, () => "{}");
  const done = useMemo(() => parseChecks(rawChecks), [rawChecks]);
  const [active, setActive] = useState("inicio");

  useEffect(() => {
    const ids = ["inicio", "mapa", ...roadmap.blocks.map((block) => block.id), "depois", "fontes"];
    function onScroll() {
      const marker = 180;
      let current = ids[0];
      for (const id of ids) {
        const node = document.getElementById(id);
        if (!node) continue;
        if (node.getBoundingClientRect().top <= marker) current = id;
      }
      setActive((previous) => (previous === current ? previous : current));
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const finished = checks.filter((item) => done[item.id]).length;
  const total = checks.length;
  const percent = total === 0 ? 0 : Math.round((finished / total) * 100);

  function toggle(id: string, value: boolean) {
    writeChecks({ ...parseChecks(readChecks()), [id]: value });
  }

  function scrollTo(id: string) {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "auto", block: "start" });
  }

  const nav = [
    { id: "inicio", label: "Ponto de partida" },
    { id: "mapa", label: "Mapa da stack" },
    ...roadmap.blocks.map((block) => ({
      id: block.id,
      label: `${block.index}  ${block.title}`,
    })),
    { id: "depois", label: "Deixar para depois" },
    { id: "fontes", label: "Fontes" },
  ];

  return (
    <div className="min-h-screen bg-[#030712] print:bg-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#071026] print:static print:border-[#d5deea] print:bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/brand/logo-white.svg"
              alt="AGERI"
              width={130}
              height={35}
              priority
              unoptimized
              className="h-8 w-auto print:hidden"
            />
            <Image
              src="/brand/logo-navy.svg"
              alt=""
              width={130}
              height={35}
              unoptimized
              className="hidden h-8 w-auto print:block"
            />
            <Separator orientation="vertical" className="hidden h-8 sm:block" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight">
                {roadmap.meta.title}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {roadmap.meta.person} · {roadmap.meta.date}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Progress value={percent} className="w-full min-w-36 flex-1 lg:w-52">
              <ProgressLabel className="sr-only">Progresso da trilha</ProgressLabel>
              <ProgressValue>
                {() => (
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {finished}/{total}
                  </span>
                )}
              </ProgressValue>
            </Progress>
            <Button
              variant="outline"
              className="no-print"
              onClick={() => {
                if (window.confirm("Limpar as marcações deste navegador?")) {
                  writeChecks({});
                }
              }}
            >
              Limpar
            </Button>
            <a
              className="no-print inline-flex h-8 items-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/80"
              href="/roadmap-observabilidade.docx"
            >
              Documento
            </a>
          </div>
        </div>
        <div className="no-print border-t border-white/8 lg:hidden">
          <div className="flex gap-2 overflow-x-auto px-4 py-2">
            {nav.map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={active === item.id ? "default" : "outline"}
                className="shrink-0"
                onClick={() => scrollTo(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="no-print hidden lg:block">
          <nav className="sticky top-28 flex flex-col gap-1" aria-label="Blocos da trilha">
            {nav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollTo(item.id)}
                className={`rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  active === item.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="flex min-w-0 flex-col gap-8">
          <section id="inicio" className="scroll-mt-40 lg:scroll-mt-24">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#8ec5ff] uppercase print:text-[#1a64d7]">
              {roadmap.meta.company}
            </p>
            <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              {roadmap.meta.subtitle}
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground print:text-[#1e293b]">
              <Rich text={roadmap.start.lead} />
            </p>
            <p className="mt-3 max-w-3xl text-base leading-7">
              <Rich text={roadmap.start.aim} />
            </p>
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {roadmap.start.already.map((item) => (
                <li
                  key={item}
                  className="rounded-lg border border-white/10 bg-white/3 px-3 py-2 text-sm leading-6 print:border-[#d5deea]"
                >
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 max-w-3xl text-sm leading-6 text-muted-foreground">
              {roadmap.order}
            </p>
          </section>

          <section id="mapa" className="scroll-mt-40 lg:scroll-mt-24">
            <h2 className="text-xl font-semibold tracking-tight">Mapa da stack</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              Cada ferramenta responde uma pergunta. A linguagem da consulta muda com o sinal.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {roadmap.signals.map((signal) => (
                <Card key={signal.name} className="gap-0 overflow-hidden py-0">
                  <div className={`h-1 ${toneBar[signal.tone] ?? "bg-primary"}`} />
                  <CardHeader className="pt-4">
                    <CardDescription>{signal.tool}</CardDescription>
                    <CardTitle>{signal.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="pb-4">
                    <p className="text-sm leading-6 text-muted-foreground">{signal.question}</p>
                    <Badge variant="outline" className="mt-3">
                      {signal.language}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
            <Card className="mt-4">
              <CardHeader>
                <CardTitle>Quem fica dono do quê</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-3">
                  {roadmap.rules.map((rule) => (
                    <li key={rule} className="text-sm leading-6">
                      <Rich text={rule} />
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </section>

          {roadmap.blocks.map((block) => {
            const blockDone = block.done.filter((_, index) => done[checkId(block.id, index)]).length;
            const samples = samplesOf(block);
            const later = laterOf(block);
            return (
              <section key={block.id} id={block.id} className="scroll-mt-40 lg:scroll-mt-24">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-[#8ec5ff] print:text-[#1a64d7]">
                      Bloco {block.index}
                    </p>
                    <h2 className="text-xl font-semibold tracking-tight">{block.title}</h2>
                  </div>
                  <Badge variant="secondary">
                    {blockDone}/{block.done.length} prontos
                  </Badge>
                </div>
                <p className="max-w-3xl text-sm leading-6">{block.outcome}</p>
                {"note" in block && block.note ? (
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                    <Rich text={block.note} />
                  </p>
                ) : null}

                <div className="mt-4 flex flex-col gap-3">
                  {block.topics.map((topic) => (
                    <Card key={topic.title} size="sm">
                      <CardHeader>
                        <CardTitle>{topic.title}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="list-disc space-y-2 pl-4">
                          {topic.points.map((point) => (
                            <li key={point} className="text-sm leading-6 text-muted-foreground print:text-[#1e293b]">
                              <Rich text={point} />
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {samples.length > 0 ? (
                  <div className="mt-3 grid gap-3">
                    {samples.map((sample) => (
                      <div
                        key={sample.label}
                        className="overflow-hidden rounded-xl border border-white/10 bg-[#07111f] print:border-[#d5deea] print:bg-[#f8fafc]"
                      >
                        <p className="border-b border-white/10 px-3 py-2 text-xs font-medium text-[#8ec5ff] print:text-[#1a64d7]">
                          {sample.label}
                        </p>
                        <pre className="overflow-x-auto px-3 py-3 font-mono text-[13px] leading-6 text-[#e2e8f0] print:text-[#0b1733]">
                          {sample.code}
                        </pre>
                      </div>
                    ))}
                  </div>
                ) : null}

                <Card className="mt-3 border-[#1a64d7]/40">
                  <CardHeader>
                    <CardTitle>Laboratório</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ol className="flex flex-col gap-2">
                      {block.lab.map((step, index) => (
                        <li key={step} className="flex gap-3 text-sm leading-6">
                          <span className="mt-0.5 font-mono text-xs text-[#8ec5ff] print:text-[#1a64d7]">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span>
                            <Rich text={step} />
                          </span>
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>

                <Card className="mt-3">
                  <CardHeader>
                    <CardTitle>Pronto quando</CardTitle>
                    <CardDescription>
                      A marcação fica neste navegador.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="flex flex-col gap-2">
                      {block.done.map((item, index) => {
                        const id = checkId(block.id, index);
                        const checked = Boolean(done[id]);
                        return (
                          <li key={id}>
                            <div
                              className="flex cursor-pointer items-start gap-3 rounded-lg px-1 py-2 hover:bg-white/5"
                              onClick={(event) => {
                                const target = event.target;
                                if (target instanceof Element && target.closest("[data-slot=checkbox]")) {
                                  return;
                                }
                                toggle(id, !checked);
                              }}
                            >
                              <Checkbox
                                aria-label={item}
                                className="mt-1"
                                checked={checked}
                                onCheckedChange={(value) => toggle(id, value === true)}
                              />
                              <span
                                className={`text-sm leading-6 ${checked ? "text-muted-foreground line-through" : ""}`}
                              >
                                {item}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </CardContent>
                </Card>

                {later.length > 0 ? (
                  <div className="mt-3">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Segunda leitura, dentro deste assunto
                    </p>
                    <ul className="mt-2 flex flex-col gap-1">
                      {later.map((item) => (
                        <li key={item} className="text-sm leading-6 text-muted-foreground">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>
            );
          })}

          <section id="depois" className="scroll-mt-40 lg:scroll-mt-24">
            <h2 className="text-xl font-semibold tracking-tight">O que deixar para depois do bloco 06</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {roadmap.defer.map((item) => (
                <li key={item} className="text-sm leading-6 text-muted-foreground">
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section id="fontes" className="scroll-mt-40 lg:scroll-mt-24">
            <h2 className="text-xl font-semibold tracking-tight">Fontes</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              Documentação oficial. Vídeo entra para destravar um laboratório, não para substituir o laboratório.
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {roadmap.sources.map((source) => (
                <li key={source.href}>
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-lg border border-white/10 px-3 py-2 text-sm text-[#8ec5ff] underline-offset-4 hover:underline print:border-[#d5deea] print:text-[#1a64d7]"
                  >
                    {source.label}
                  </a>
                </li>
              ))}
            </ul>
            <footer className="mt-10 border-t border-white/10 pt-4 text-xs leading-5 text-muted-foreground print:border-[#d5deea] print:text-[#334155]">
              <p>{roadmap.meta.company}</p>
              <p>{roadmap.meta.address}</p>
              <p>
                {roadmap.meta.email} · {roadmap.meta.site.replace("https://", "")}
              </p>
              <p className="mt-2">
                Documento interno de estudo · {roadmap.meta.person} · {roadmap.meta.date}
              </p>
            </footer>
          </section>
        </main>
      </div>
    </div>
  );
}

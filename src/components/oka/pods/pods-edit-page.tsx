import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { HeaderBand } from "./header-band";
import { PodsButton } from "./pods-button";
import { getPod, updatePod } from "@/lib/pods/pods.functions";
import { encounterTopic, podEditSchema, podLocalTime, podUtcTime } from "@/lib/pods/edit";

type PodData = Awaited<ReturnType<typeof getPod>>;

export function PodsEditPage({ podId }: { podId: string }) {
  const fetchPod = useServerFn(getPod);
  const query = useQuery({ queryKey: ["pod", podId], queryFn: () => fetchPod({ data: { podId } }) });
  if (query.isPending) return <div className="pods-ui pods-wrap py-12">Loading…</div>;
  if (query.isError || !query.data.pod) return <div className="pods-ui pods-wrap py-12"><p role="alert">Couldn't load this pod.</p><PodsButton href="/pods" variant="outline">Back to pods</PodsButton></div>;
  if (!query.data.canEdit) return <div className="pods-ui pods-wrap py-12"><p role="alert">Only this pod's host or an admin can edit it.</p><PodsButton href={`/pods/${podId}`} variant="outline">Back to pod</PodsButton></div>;
  if (query.data.encounters.length !== 3) return <div className="pods-ui pods-wrap py-12"><p role="alert">This pod needs three encounters before it can be edited.</p><PodsButton href={`/pods/${podId}`} variant="outline">Back to pod</PodsButton></div>;
  return <PodEditForm key={podId} initial={query.data} />;
}

function PodEditForm({ initial }: { initial: PodData }) {
  const pod = initial.pod;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const savePod = useServerFn(updatePod);
  const [title, setTitle] = useState(pod?.title ?? "");
  const [description, setDescription] = useState(pod?.description ?? "");
  const [timezone, setTimezone] = useState(pod?.timezone ?? "UTC");
  const [meetUrl, setMeetUrl] = useState(pod?.meet_url ?? "");
  const [encounters, setEncounters] = useState(() => initial.encounters.map((enc) => ({
    id: enc.id, index: enc.session_index, topic: encounterTopic(enc.title),
    starts: podLocalTime(enc.starts_at, pod?.timezone ?? "UTC"),
    ends: enc.ends_at ? podLocalTime(enc.ends_at, pod?.timezone ?? "UTC") : "",
  })));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!pod) return null;
  const podId = pod.id;
  const field = "min-h-12 w-full min-w-0 rounded-[var(--pods-radius-md)] border border-[color:var(--pods-line-control)] bg-[color:var(--pods-surface-card)] px-4 font-normal";

  function changeEncounter(id: string, key: "topic" | "starts" | "ends", value: string) {
    setEncounters((before) => before.map((enc) => enc.id === id ? { ...enc, [key]: value } : enc));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const data = podEditSchema.parse({
        podId, title, description: description.trim() || null, timezone,
        meetUrl: meetUrl.trim() || null,
        encounters: encounters.map((enc) => ({ id: enc.id, topic: enc.topic,
          startsAt: podUtcTime(enc.starts, timezone), endsAt: enc.ends ? podUtcTime(enc.ends, timezone) : null })),
      });
      await savePod({ data });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["pod", podId] }),
        queryClient.invalidateQueries({ queryKey: ["pods-published"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "pending-pods"] }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
      ]);
      await navigate({ to: "/pods/$podId", params: { podId } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the pod.");
    } finally { setSaving(false); }
  }

  return <div className="pods-ui pb-16">
    <HeaderBand tone="sun" eyebrow="Facilitator" title={<>Edit <i>your pod</i></>} />
    <div className="pods-wrap py-8">
      <Link to="/pods/$podId" params={{ podId }} className="pods-btn pods-btn-ghost mb-6">Back to pod</Link>
      <form onSubmit={onSubmit} className="mx-auto flex max-w-3xl flex-col gap-6">
        <fieldset disabled={saving} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
          <label className="flex flex-col gap-2 text-sm font-semibold">Pod name<input className={field} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} /></label>
          <label className="flex flex-col gap-2 text-sm font-semibold">Description<textarea className={`${field} min-h-32 py-3`} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} /></label>
          <label className="flex flex-col gap-2 text-sm font-semibold">Time zone<input className={field} value={timezone} onChange={(e) => setTimezone(e.target.value)} required maxLength={80} /></label>
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-4 text-lg font-semibold">Three encounters</legend>
            <div className="flex flex-col gap-6">{encounters.map((enc) => <section key={enc.id} className="border-t border-[color:var(--pods-line-hairline)] pt-4">
              <h2 className="mb-3 text-base font-semibold">Encounter {enc.index}</h2>
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-2 text-sm font-semibold">Topic<input className={field} value={enc.topic} onChange={(e) => changeEncounter(enc.id, "topic", e.target.value)} required maxLength={80} /></label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold">Starts · {timezone}<input className={field} type="datetime-local" step="1" value={enc.starts} onChange={(e) => changeEncounter(enc.id, "starts", e.target.value)} required /></label>
                  <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold">Ends · {timezone} (optional)<input className={field} type="datetime-local" step="1" value={enc.ends} onChange={(e) => changeEncounter(enc.id, "ends", e.target.value)} /></label>
                </div>
              </div>
            </section>)}</div>
          </fieldset>
          <label className="flex flex-col gap-2 text-sm font-semibold">Meeting link<input className={field} type="url" value={meetUrl} onChange={(e) => setMeetUrl(e.target.value)} placeholder="https://meet.google.com/…" /></label>
        </fieldset>
        {error ? <p role="alert" className="rounded-[var(--pods-radius-md)] bg-[color:var(--pods-tint-fire)] p-4 text-sm text-[color:var(--pods-ink-fire)]">{error}</p> : null}
        <div className="flex flex-wrap gap-3"><PodsButton type="submit" disabled={saving}><Save size={18} strokeWidth={1.5} />{saving ? "Saving…" : "Save changes"}</PodsButton><PodsButton variant="outline" disabled={saving} onClick={() => void navigate({ to: "/pods/$podId", params: { podId } })}>Cancel</PodsButton></div>
      </form>
    </div>
  </div>;
}
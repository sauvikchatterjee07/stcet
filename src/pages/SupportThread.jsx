import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { api } from "../lib/api";
import { useAuth } from "../lib/authContext";
import { RealtimeEvents, RealtimeStatus, supportTicketTopic } from "../lib/realtime";
import { useRealtimeEvent, useRealtimeReconnect, useRealtimeStatus, useRealtimeTopic } from "../lib/useRealtime";
import { RESOLUTION_LABELS, STATUS_LABELS, appendMessage, categoryLabel, formatWhen } from "../lib/supportCopy";

const fieldClass = "mt-1.5 w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white outline-none transition-colors focus:border-stcet-gold";

async function uploadImage(file) {
  const presign = await api.post("/support/uploads/presign", {
    fileName: file.name,
    fileType: file.type || "image/png",
  });
  const formData = new FormData();
  Object.entries(presign.data.post.fields).forEach(([key, value]) => formData.append(key, value));
  formData.append("file", file);
  const uploaded = await fetch(presign.data.post.url, { method: "POST", body: formData });
  if (!uploaded.ok) throw new Error("The screenshot could not be uploaded");
  return presign.data.publicUrl;
}

export default function SupportThread() {
  const { ticketId } = useParams();
  const { user } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const threadRef = useRef(null);
  const live = useRealtimeStatus();

  useRealtimeTopic(ticketId ? supportTicketTopic(ticketId) : null);

  const load = async () => {
    const response = await api.get(`/support/${ticketId}`);
    setTicket(response.data.ticket);
    setMessages(response.data.messages || []);
    setError("");
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    load()
      .catch((err) => {
        if (active) setError(err?.response?.data?.error || "This ticket could not be opened.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ticketId]);

  useRealtimeReconnect(() => {
    load().catch(() => setError("This ticket could not be refreshed."));
  });

  useRealtimeEvent(RealtimeEvents.SUPPORT_CHANGED, (data) => {
    if (!data?.ticket || data.ticket.id !== ticketId) return;
    setTicket((current) => (current ? { ...current, ...data.ticket } : data.ticket));
    if (data.message) setMessages((current) => appendMessage(current, data.message));
  });

  useEffect(() => {
    const node = threadRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages.length]);

  const send = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError("");
    try {
      const imageUrls = [];
      for (const file of files) imageUrls.push(await uploadImage(file));
      const response = await api.post(`/support/${ticketId}/messages`, { body, imageUrls });
      setTicket(response.data.ticket);
      setMessages((current) => appendMessage(current, response.data.message));
      setBody("");
      setFiles([]);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "The reply could not be sent.");
    } finally {
      setSending(false);
    }
  };

  if (loading) return <div className="stcet-panel rounded-[28px] px-6 py-8 text-white/60">Loading ticket...</div>;
  if (!ticket) {
    return (
      <div>
        <p className="text-sm text-stcet-red">{error || "Ticket not found."}</p>
        <Link to="/support" className="mt-4 inline-flex text-sm text-stcet-gold">Back to support</Link>
      </div>
    );
  }

  return (
    <div className="stcet-page">
      <Link to="/support" className="text-sm text-white/55 hover:text-stcet-gold">All tickets</Link>
      <div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="stcet-chip rounded-full px-3 py-1 text-stcet-gold">{STATUS_LABELS[ticket.status]}</span>
          <span className="text-white/50">{categoryLabel(ticket.category)}</span>
          {ticket.courseTitle ? <span className="text-stcet-cyan">{ticket.courseTitle}</span> : null}
          {ticket.stcetTestTitle ? <span className="text-white/70">{ticket.stcetTestTitle}</span> : null}
        </div>
        <h2 className="mt-3 text-3xl font-semibold text-white">{ticket.subject}</h2>
        {ticket.resolution ? (
          <p className="mt-2 text-sm text-green-400">Resolution: {RESOLUTION_LABELS[ticket.resolution]}</p>
        ) : null}
      </div>

      {live === RealtimeStatus.RECONNECTING ? (
        <p className="text-sm text-stcet-cyan">Reconnecting. This thread will catch up when the line is back.</p>
      ) : null}

      <div ref={threadRef} className="stcet-panel max-h-[32rem] space-y-3 overflow-y-auto rounded-[28px] px-5 py-5">
        {messages.map((message) => {
          const mine = message.authorId === user?.id;
          return (
            <article key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-3xl px-4 py-3 ${mine ? "bg-stcet-gold/15" : "bg-white/5"}`}>
                <p className="text-xs font-semibold text-white/50">{mine ? "You" : message.authorName}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-white">{message.body}</p>
                {message.imageUrls?.length ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {message.imageUrls.map((url) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        <img src={url} alt="" className="h-24 w-24 rounded-xl object-cover" />
                      </a>
                    ))}
                  </div>
                ) : null}
                <p className="mt-2 text-[11px] text-white/40">{formatWhen(message.createdAt)}</p>
              </div>
            </article>
          );
        })}
      </div>

      <form onSubmit={send} className="stcet-panel rounded-[28px] px-5 py-5">
        <label className="block text-sm text-white/80">
          Reply
          <textarea className={`${fieldClass} min-h-24`} value={body} onChange={(event) => setBody(event.target.value)} placeholder={ticket.status === "RESOLVED" ? "A reply opens this ticket again." : "Write your reply"} />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="cursor-pointer text-sm font-semibold text-stcet-gold">
            Add image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              disabled={files.length >= 3}
              onChange={(event) => {
                const next = [...event.target.files].filter((file) => file.type.startsWith("image/"));
                setFiles((current) => [...current, ...next].slice(0, 3));
                event.target.value = "";
              }}
            />
          </label>
          {files.map((file) => (
            <button key={`${file.name}-${file.size}`} type="button" className="text-xs text-white/50" onClick={() => setFiles((current) => current.filter((item) => item !== file))}>
              {file.name} · remove
            </button>
          ))}
          <button type="submit" disabled={sending || !body.trim()} className="stcet-button-primary ml-auto rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-60">
            {sending ? "Sending..." : "Send"}
          </button>
        </div>
        {error ? <p className="mt-3 text-sm text-stcet-red">{error}</p> : null}
      </form>
    </div>
  );
}

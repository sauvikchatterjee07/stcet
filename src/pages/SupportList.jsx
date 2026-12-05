import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../lib/api";
import { RealtimeEvents, RealtimeStatus } from "../lib/realtime";
import { useRealtimeEvent, useRealtimeReconnect, useRealtimeStatus } from "../lib/useRealtime";
import { STATUS_LABELS, SUPPORT_SOURCE, categoryLabel, formatWhen, mergeTicket } from "../lib/supportCopy";

export default function SupportList() {
  const [access, setAccess] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const live = useRealtimeStatus();

  const load = async () => {
    const [accessRes, listRes] = await Promise.all([
      api.get("/support/access"),
      api.get("/support"),
    ]);
    setAccess(accessRes.data);
    setTickets(listRes.data);
  };

  useEffect(() => {
    let active = true;
    load()
      .catch((err) => {
        if (active) setError(err?.response?.data?.error || "Support could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useRealtimeReconnect(() => {
    load().catch(() => setError("Support could not be refreshed."));
  });

  useRealtimeEvent(RealtimeEvents.SUPPORT_CHANGED, (data) => {
    if (!data?.ticket) return;
    setTickets((current) => mergeTicket(current, data.ticket, SUPPORT_SOURCE));
  });

  return (
    <div className="stcet-page">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-stcet-gold">Help</p>
          <h2 className="mt-2 text-3xl font-semibold text-white">Support</h2>
          <p className="mt-2 max-w-2xl text-sm text-white/60">
            A broken test, a batch question, a doubt, or an idea. Replies stay on this page.
          </p>
        </div>
        {access?.canCreate ? (
          <Link to="/support/new" className="stcet-button-primary rounded-full px-5 py-2.5 text-sm font-semibold">
            New ticket
          </Link>
        ) : null}
      </div>

      {live === RealtimeStatus.RECONNECTING ? (
        <p className="text-sm text-stcet-cyan">Reconnecting. New replies will show when the line is back.</p>
      ) : null}
      {error ? <p className="text-sm text-stcet-red">{error}</p> : null}
      {loading ? <div className="stcet-panel rounded-[28px] px-6 py-8 text-white/60">Loading tickets...</div> : null}

      {!loading && access && !access.canCreate ? (
        <div className="stcet-panel rounded-[28px] px-6 py-8">
          <h3 className="text-xl font-semibold text-white">Tickets are for training students</h3>
          <p className="mt-2 text-sm text-white/65">{access.reason}</p>
        </div>
      ) : null}

      {!loading && access?.canCreate && tickets.length === 0 ? (
        <div className="stcet-panel rounded-[28px] px-6 py-10 text-center">
          <h3 className="text-xl font-semibold text-white">No tickets yet</h3>
          <p className="mt-2 text-sm text-white/60">Tell us what is getting in the way.</p>
        </div>
      ) : null}

      <div className="grid gap-4">
        {tickets.map((ticket) => (
          <Link key={ticket.id} to={`/support/${ticket.id}`} className="stcet-panel block rounded-[28px] px-6 py-5 transition-transform hover:-translate-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="stcet-chip rounded-full px-3 py-1 text-stcet-gold">{STATUS_LABELS[ticket.status] || ticket.status}</span>
              <span className="text-white/50">{categoryLabel(ticket.category)}</span>
              {ticket.hasStudentUnread ? <span className="rounded-full bg-stcet-gold px-2 py-0.5 font-bold text-stcet-black">New reply</span> : null}
              <span className="ml-auto text-white/40">{formatWhen(ticket.lastMessageAt)}</span>
            </div>
            <h3 className="mt-3 text-xl font-semibold text-white">{ticket.subject}</h3>
            <p className="mt-2 line-clamp-2 text-sm text-white/65">{ticket.preview}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

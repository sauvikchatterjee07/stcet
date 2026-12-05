import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { api } from "../lib/api";
import { CATEGORIES } from "../lib/supportCopy";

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

export default function SupportNew() {
  const navigate = useNavigate();
  const [access, setAccess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("TECHNICAL");
  const [courseId, setCourseId] = useState("");
  const [testId, setTestId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/support/access")
      .then((response) => {
        if (!active) return;
        setAccess(response.data);
        if (response.data.courses?.[0]) setCourseId(response.data.courses[0].id);
      })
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

  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      const imageUrls = [];
      for (const file of files) imageUrls.push(await uploadImage(file));
      const response = await api.post("/support", {
        category,
        subject,
        body,
        courseId: courseId || null,
        lessonId: null,
        stcetTestId: category === "DOUBT" && testId ? testId : null,
        imageUrls,
      });
      navigate(`/support/${response.data.ticket.id}`);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "The ticket could not be sent.");
      setSending(false);
    }
  };

  if (loading) return <div className="stcet-panel rounded-[28px] px-6 py-8 text-white/60">Loading...</div>;

  if (access && !access.canCreate) {
    return (
      <div className="stcet-panel rounded-[28px] px-6 py-8">
        <h2 className="text-2xl font-semibold text-white">New ticket</h2>
        <p className="mt-2 text-sm text-white/65">{access.reason}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="stcet-panel space-y-5 rounded-[28px] px-6 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.35em] text-stcet-gold">Help</p>
        <h2 className="mt-2 text-3xl font-semibold text-white">New ticket</h2>
        {access?.batch ? <p className="mt-2 text-sm text-white/60">STCET batch {access.batch}</p> : null}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCategory(item.id)}
            className={`rounded-2xl border px-4 py-3 text-left transition-colors ${
              category === item.id ? "border-stcet-gold bg-stcet-gold/10" : "border-white/10 hover:border-stcet-gold/40"
            }`}
          >
            <span className="block text-sm font-semibold text-white">{item.label}</span>
            <span className="mt-1 block text-xs text-white/55">{item.hint}</span>
          </button>
        ))}
      </div>

      {access?.courses?.length ? (
        <label className="block text-sm text-white/80">
          Paid batch, if this is about one
          <select className={fieldClass} value={courseId} onChange={(event) => setCourseId(event.target.value)}>
            <option value="">Not a specific batch</option>
            {access.courses.map((course) => (
              <option key={course.id} value={course.id}>{course.title}</option>
            ))}
          </select>
        </label>
      ) : null}

      {category === "DOUBT" ? (
        <label className="block text-sm text-white/80">
          Test, if you know which one
          <select className={fieldClass} value={testId} onChange={(event) => setTestId(event.target.value)}>
            <option value="">Not a specific test</option>
            {(access?.tests || []).map((test) => (
              <option key={test.id} value={test.id}>{test.title}</option>
            ))}
          </select>
        </label>
      ) : null}

      <label className="block text-sm text-white/80">
        Subject
        <input className={fieldClass} value={subject} onChange={(event) => setSubject(event.target.value)} minLength={3} maxLength={160} required />
      </label>
      <label className="block text-sm text-white/80">
        What happened?
        <textarea className={`${fieldClass} min-h-32`} value={body} onChange={(event) => setBody(event.target.value)} required />
      </label>

      <div>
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
        <p className="mt-1 text-xs text-white/45">Up to 3 images. Optional.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {files.map((file) => (
            <button key={`${file.name}-${file.size}`} type="button" className="text-xs text-white/60" onClick={() => setFiles((current) => current.filter((item) => item !== file))}>
              {file.name} · remove
            </button>
          ))}
        </div>
      </div>

      {error ? <p className="text-sm text-stcet-red">{error}</p> : null}
      <div className="flex items-center gap-4">
        <button type="submit" disabled={sending} className="stcet-button-primary rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-60">
          {sending ? "Sending..." : "Open ticket"}
        </button>
        <Link to="/support" className="text-sm text-white/60">Cancel</Link>
      </div>
    </form>
  );
}

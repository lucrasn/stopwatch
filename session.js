/* MIT License. Copyright © 2023 Aliaksei Zhuk; modifications © 2026 Lucas N. Araujo.
 * State machine shared by the GNOME 42 adapter and its tests. No vault writes. */
var Recorder = class Recorder {
    constructor(state = null) { this.state = state; }
    start(now, mono, id, importId, activity = 'Cronômetro GNOME', category = 'Geral', zone = 'UTC') {
        if (this.state && !['completed', 'cancelled'].includes(this.state.status)) throw Error('Finalize a sessão anterior.');
        this.state = {schema_version: 1, session_id: id, import_id: importId, activity, category,
            time_zone: zone, started_at: now, status: 'running', segments: [],
            open_segment_started_at: now, checkpoint_at: now, checkpoint_mono_us: mono,
            checkpoint_ms: 0, auto_resume: false};
        return this.state;
    }
    duration() { const s = this.state; return s ? s.segments.reduce((n, x) => n + x.duration_ms, 0) + s.checkpoint_ms : 0; }
    checkpoint(now, mono) {
        const s = this.state;
        if (!s || s.status !== 'running') return s;
        const wall = Date.parse(now) - Date.parse(s.checkpoint_at);
        const elapsed = Math.round((mono - s.checkpoint_mono_us) / 1000);
        if (elapsed < 0 || wall < 0 || Math.abs(wall - elapsed) > 5000) {
            const end = s.checkpoint_at;
            if (s.checkpoint_ms > 0 && Date.parse(end) > Date.parse(s.open_segment_started_at))
                s.segments.push({start: s.open_segment_started_at, end, duration_ms: s.checkpoint_ms});
            s.status = 'needs_review'; s.open_segment_started_at = null; s.checkpoint_at = null;
            s.checkpoint_ms = 0; return s;
        }
        s.checkpoint_ms += elapsed; s.checkpoint_at = now; s.checkpoint_mono_us = mono;
        return s;
    }
    pause(now, mono, review = false) {
        const s = this.checkpoint(now, mono);
        if (!s || s.status !== 'running') return s;
        if (Date.parse(now) > Date.parse(s.open_segment_started_at))
            s.segments.push({start: s.open_segment_started_at, end: now, duration_ms: s.checkpoint_ms});
        s.checkpoint_ms = 0; s.open_segment_started_at = null; s.checkpoint_at = null;
        s.status = review ? 'needs_review' : 'paused';
        return s;
    }
    resume(now, mono) {
        const s = this.state;
        if (!s || !['paused', 'needs_review'].includes(s.status)) throw Error('Sessão não está pausada.');
        s.status = 'running'; s.open_segment_started_at = now; s.checkpoint_at = now;
        s.checkpoint_mono_us = mono; s.checkpoint_ms = 0; s.auto_resume = false;
        return s;
    }
    recover(now, mono, countGap = false) {
        const s = this.state;
        if (!s || s.status !== 'running') return s;
        if (countGap) { this.checkpoint(now, mono); if (s.status === 'running') return s; }
        const end = s.checkpoint_at;
        if (s.checkpoint_ms > 0 && Date.parse(end) > Date.parse(s.open_segment_started_at))
            s.segments.push({start: s.open_segment_started_at, end, duration_ms: s.checkpoint_ms});
        s.status = 'needs_review'; s.open_segment_started_at = null; s.checkpoint_at = null;
        s.checkpoint_ms = 0; s.auto_resume = false;
        return s;
    }
    finish(now, mono) {
        const s = this.state;
        if (!s) return null;
        if (s.status === 'running') this.pause(now, mono);
        if (!['paused', 'needs_review'].includes(s.status)) throw Error('Sessão inválida.');
        if (!s.segments.length) throw Error('Sessão vazia; cancele em vez de publicar.');
        const duration = s.segments.reduce((n, x) => n + x.duration_ms, 0);
        const result = {schema_version: 1, import_id: s.import_id, session_id: s.session_id,
            activity: s.activity, category: s.category, time_zone: s.time_zone,
            started_at: s.started_at, ended_at: now, duration_ms: duration, segments: s.segments};
        s.status = 'completed'; s.ended_at = now; return result;
    }
    cancel() { if (this.state) this.state.status = 'cancelled'; this.state = null; }
};

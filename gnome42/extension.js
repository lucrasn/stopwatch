/** MIT License
 * Copyright © 2023 Aliaksei Zhuk
 * Modifications Copyright © 2026 Lucas N. Araujo
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY.
 * SPDX-License-Identifier: MIT
 */
const {Clutter, GObject, St, GLib} = imports.gi;
const Main = imports.ui.main;
const MainLoop = imports.mainloop;
const PanelMenu = imports.ui.panelMenu;
const Me = imports.misc.extensionUtils.getCurrentExtension();
const Core = Me.imports.session;
const Store = Me.imports.queue;
const Misc = Me.imports.misc;

function now() { return new Date().toISOString(); }
function mono() { return GLib.get_monotonic_time(); }
function completedPayload(s) {
    return {schema_version: 1, import_id: s.import_id, session_id: s.session_id,
        activity: s.activity, category: s.category, time_zone: s.time_zone,
        started_at: s.started_at, ended_at: s.ended_at,
        duration_ms: s.segments.reduce((n, x) => n + x.duration_ms, 0), segments: s.segments};
}

const Indicator = GObject.registerClass(class Indicator extends PanelMenu.Button {
    _init() {
        super._init(0.0, 'Stopwatch Time Ledger');
        this.queue = new Store.Queue(GLib);
        this.config = this.queue.config();
        this.recorder = new Core.Recorder(this.queue.load());
        const s = this.recorder.state;
        if (s && s.status === 'completed') {
            this.queue.publish(completedPayload(s)); this.queue.save(null); this.recorder.state = null;
        } else if (s && s.status === 'running') {
            this.recorder.recover(now(), mono(), !this.config.pause_on_lock);
            this.queue.save(this.recorder.state);
        }
        this._label = new St.Label({text: '', y_align: Clutter.ActorAlign.CENTER, style_class: 'paused'});
        this.add_child(this._label);
        this.connect('event', this._onEvent.bind(this));
        this.timeout = MainLoop.timeout_add(1000, () => {
            this._render(); return true;
        });
        this._render();
    }
    _render() {
        if (!this._label) return;
        const s = this.recorder.state;
        let ms = this.recorder.duration();
        if (s && s.status === 'running') {
            const delta = Math.round((mono() - s.checkpoint_mono_us) / 1000);
            ms += Math.max(0, delta);
            if (delta >= 30000) {
                this.recorder.checkpoint(now(), mono()); this.queue.save(this.recorder.state);
            }
        }
        this._label.set_text(`${s && s.status === 'needs_review' ? '⚠ ' : ''}${Misc.formatTime(ms / 1000)}`);
        this._label.set_style_class_name(s && s.status === 'running' ? 'normal' : 'paused');
    }
    _onEvent(_actor, event) {
        if (event.type() !== Clutter.EventType.BUTTON_RELEASE) return Clutter.EVENT_PROPAGATE;
        try {
            const s = this.recorder.state;
            if (event.get_button() === 1) {
                if (!s) {
                    this.recorder.start(now(), mono(), GLib.uuid_string_random(), GLib.uuid_string_random(),
                        this.config.default_activity || 'Cronômetro GNOME', this.config.default_category || 'Geral',
                        Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
                } else if (s.status === 'running') this.recorder.pause(now(), mono());
                else this.recorder.resume(now(), mono());
                this.queue.save(this.recorder.state);
            } else if (event.get_button() === 3) {
                if (event.get_state() & Clutter.ModifierType.CONTROL_MASK) {
                    this.recorder.cancel(); this.queue.save(null);
                } else if (s) {
                    const payload = this.recorder.finish(now(), mono());
                    this.queue.save(this.recorder.state);
                    this.queue.publish(payload);
                    this.queue.save(null); this.recorder.state = null;
                    Main.notify('Stopwatch', 'Sessão enviada à fila do Obsidian.');
                }
            }
            this._render();
        } catch (error) { logError(error); Main.notify('Stopwatch', String(error.message || error)); }
        return Clutter.EVENT_STOP;
    }
    destroy() {
        if (this.recorder && this.recorder.state?.status === 'running') {
            if (this.config.pause_on_lock) this.recorder.pause(now(), mono());
            else this.recorder.checkpoint(now(), mono());
            this.queue.save(this.recorder.state);
        }
        if (this.timeout) { MainLoop.source_remove(this.timeout); this.timeout = null; }
        this._label.destroy(); this._label = null;
        super.destroy();
    }
});
class Extension {
    constructor(uuid) { this._uuid = uuid; }
    enable() { this._indicator = new Indicator(); Main.panel.addToStatusArea(this._uuid, this._indicator); }
    disable() { this._indicator.destroy(); this._indicator = null; }
}
function init(meta) { return new Extension(meta.uuid); }

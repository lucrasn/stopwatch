/* MIT License. Copyright © 2026 Lucas N. Araujo.
 * Persistent private state and immutable per-session outbox for Time Ledger. */
var Queue = class Queue {
    constructor(GLib) {
        this.GLib = GLib;
        const home = GLib.get_home_dir();
        this.root = GLib.build_filenamev([GLib.getenv('XDG_DATA_HOME') || `${home}/.local/share`, 'obsidian-time-ledger', 'queue-v1']);
        this.stateDir = GLib.build_filenamev([GLib.getenv('XDG_STATE_HOME') || `${home}/.local/state`, 'obsidian-time-ledger']);
        this.stateFile = GLib.build_filenamev([this.stateDir, 'stopwatch-state.json']);
        for (const dir of [this.root, `${this.root}/ready`, this.stateDir])
            if (GLib.mkdir_with_parents(dir, 0o700) !== 0) throw Error(`Não foi possível criar ${dir}`);
    }
    _write(file, value) {
        const flags = this.GLib.FileSetContentsFlags.CONSISTENT | this.GLib.FileSetContentsFlags.DURABLE;
        this.GLib.file_set_contents_full(file, JSON.stringify(value, null, 2), flags, 0o600);
    }
    save(state) { this._write(this.stateFile, {schema_version: 1, session: state || null}); }
    config() {
        const home = this.GLib.get_home_dir();
        const file = this.GLib.build_filenamev([this.GLib.getenv('XDG_CONFIG_HOME') || `${home}/.config`, 'obsidian-time-ledger', 'stopwatch.json']);
        if (!this.GLib.file_test(file, this.GLib.FileTest.EXISTS)) return {pause_on_lock: true};
        const [ok, bytes] = this.GLib.file_get_contents(file);
        if (!ok) throw Error('Configuração do Stopwatch indisponível.');
        const value = JSON.parse(new TextDecoder().decode(bytes));
        if (typeof value.pause_on_lock !== 'boolean') throw Error('pause_on_lock deve ser booleano.');
        return value;
    }
    load() {
        if (!this.GLib.file_test(this.stateFile, this.GLib.FileTest.EXISTS)) return null;
        const [ok, bytes] = this.GLib.file_get_contents(this.stateFile);
        if (!ok) throw Error('Estado do cronômetro indisponível.');
        const data = JSON.parse(new TextDecoder().decode(bytes));
        if (data.schema_version !== 1) throw Error('Versão de estado desconhecida.');
        return data.session || null;
    }
    publish(payload) {
        const file = `${this.root}/ready/${payload.session_id}.json`;
        const receipt = `${this.root}/ack/${payload.session_id}.json`;
        if (this.GLib.file_test(file, this.GLib.FileTest.EXISTS) || this.GLib.file_test(receipt, this.GLib.FileTest.EXISTS))
            return 'already_published';
        this._write(file, payload);
        return 'published';
    }
};

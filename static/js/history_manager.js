// Simple, decoupled history manager for undo/redo snapshots
// Usage: HistoryManager.init({ getState, setState, onChange });
// Then call HistoryManager.push() after each meaningful mutation.

(function(global) {
    const DEFAULT_MAX = 100;

    class HistoryManager {
        constructor() {
            this.stack = [];
            this.index = -1;
            this.max = DEFAULT_MAX;
            this.getState = null;
            this.setState = null;
            this.onPointerChange = null;
            this.isPushing = false;
        }

        init(options) {
            this.getState = options && options.getState;
            this.setState = options && options.setState;
            this.onPointerChange = options && options.onChange;
            this.max = (options && options.max) || DEFAULT_MAX;
            this.stack = [];
            this.index = -1;
            if (this.getState) {
                this._pushInternal(this._clone(this.getState()));
            }
            this._bindKeyboard();
        }

        _pushInternal(snapshot) {
            // Initialize stack with a snapshot without comparing with current
            this.stack = [snapshot];
            this.index = 0;
            this._notify();
        }

        _bindKeyboard() {
            if (this._keyboardBound) return;
            this._keyboardBound = true;
            window.addEventListener('keydown', (e) => {
                const isMac = navigator.platform.toUpperCase().includes('MAC');
                const ctrlOrCmd = isMac ? e.metaKey : e.ctrlKey;
                if (!ctrlOrCmd) return;
                if (e.key === 'z' || e.key === 'Z') {
                    e.preventDefault();
                    if (e.shiftKey) {
                        this.redo();
                    } else {
                        this.undo();
                    }
                }
                if ((e.key === 'y' || e.key === 'Y') && !e.shiftKey) {
                    e.preventDefault();
                    this.redo();
                }
            });
        }

        canUndo() { return this.index > 0; }
        canRedo() { return this.index >= 0 && this.index < this.stack.length - 1; }

        push() {
            if (!this.getState) return;
            if (this.isPushing) return;
            this.isPushing = true;
            try {
                const snapshot = this._clone(this.getState());
                const current = this.stack[this.index];
                if (current && this._shallowEqual(current, snapshot)) return;
                this._truncateForward();
                this.stack.push(snapshot);
                if (this.stack.length > this.max) {
                    this.stack.shift();
                } else {
                    this.index++;
                }
                this._notify();
            } finally {
                this.isPushing = false;
            }
        }

        undo() {
            if (!this.canUndo() || !this.setState) return;
            this.index--;
            const snapshot = this.stack[this.index];
            this.setState(this._clone(snapshot));
            this._notify();
        }

        redo() {
            if (!this.canRedo() || !this.setState) return;
            this.index++;
            const snapshot = this.stack[this.index];
            this.setState(this._clone(snapshot));
            this._notify();
        }

        clear() {
            this.stack = [];
            this.index = -1;
            this._notify();
        }

        _truncateForward() {
            if (this.index < this.stack.length - 1) {
                this.stack = this.stack.slice(0, this.index + 1);
            }
        }

        _notify() {
            if (typeof this.onPointerChange === 'function') {
                this.onPointerChange({ index: this.index, length: this.stack.length });
            }
        }

        _clone(state) {
            return JSON.parse(JSON.stringify(state));
        }

        _shallowEqual(a, b) {
            try {
                return JSON.stringify(a) === JSON.stringify(b);
            } catch (e) {
                return false;
            }
        }
    }

    global.HistoryManager = new HistoryManager();
})(window);



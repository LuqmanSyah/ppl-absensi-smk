/** Daftar dengan isi terbatas: jika penuh, isi paling lama dibuang. Dipakai supaya RAM tidak terus bertambah. */
export class RingBuffer<T> {
  #items: T[] = [];
  readonly capacity: number;

  constructor(capacity: number) {
    this.capacity = capacity;
  }

  push(item: T) {
    this.#items.push(item);
    if (this.#items.length > this.capacity) this.#items.shift();
  }

  /** Salinan isinya, terbaru lebih dulu. */
  newestFirst(): T[] {
    return this.#items.toReversed();
  }
}

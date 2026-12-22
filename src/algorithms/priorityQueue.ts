import { PriorityQueue } from '../interfaces';

/**
 * Functional binary heap factory (zero classes).
 * If compare(a, b) < 0, `a` has higher priority and is popped before `b`.
 * - Min-Heap example: (a, b) => a - b
 * - Max-Heap example: (a, b) => b - a
 */
export const createPriorityQueue = <T>(
  compare: (a: T, b: T) => number,
): PriorityQueue<T> => {
  const heap: T[] = [];

  const swap = (i: number, j: number): void => {
    const temp = heap[i];
    heap[i] = heap[j];
    heap[j] = temp;
  };

  const siftUp = (startIndex: number): void => {
    let index = startIndex;
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (compare(heap[index], heap[parentIndex]) >= 0) {
        break;
      }
      swap(index, parentIndex);
      index = parentIndex;
    }
  };

  const siftDown = (startIndex: number): void => {
    let index = startIndex;
    const length = heap.length;

    while (true) {
      const leftIndex = index * 2 + 1;
      const rightIndex = index * 2 + 2;
      let highestPriority = index;

      if (leftIndex < length && compare(heap[leftIndex], heap[highestPriority]) < 0) {
        highestPriority = leftIndex;
      }
      if (rightIndex < length && compare(heap[rightIndex], heap[highestPriority]) < 0) {
        highestPriority = rightIndex;
      }
      if (highestPriority === index) {
        break;
      }

      swap(index, highestPriority);
      index = highestPriority;
    }
  };

  return {
    push: (item: T): void => {
      heap.push(item);
      siftUp(heap.length - 1);
    },

    pop: (): T | undefined => {
      if (heap.length === 0) {
        return undefined;
      }
      if (heap.length === 1) {
        return heap.pop();
      }

      const top = heap[0];
      const last = heap.pop() as T;
      heap[0] = last;
      siftDown(0);
      return top;
    },

    peek: (): T | undefined => heap[0],

    size: (): number => heap.length,

    isEmpty: (): boolean => heap.length === 0,

    toArray: (): T[] => [...heap],
  };
};

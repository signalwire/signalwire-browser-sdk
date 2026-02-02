import { Subject, ReplaySubject, BehaviorSubject, merge, map, skip } from 'rxjs';

import type { Observable, Subscription, Observer } from 'rxjs';

export abstract class Destroyable {
  protected destroyed$ = new Subject<void>();
  protected subscriptions: Subscription[] = [];
  protected subjects: Subject<unknown>[] = [];

  public destroy(): void {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    this.subjects.forEach((subject) => subject.complete());
    this.destroyed$.next();
    this.destroyed$.complete();
  }

  protected subscribeTo<T>(
    observable: Observable<T>,
    observerOrNext: Partial<Observer<T>> | ((value: T) => void) | undefined
  ): void {
    const subscription = observable.subscribe(observerOrNext);
    this.subscriptions.push(subscription);
  }

  protected createSubject<T>(): Subject<T> {
    const subject = new Subject<T>();
    this.subjects.push(subject as Subject<unknown>);
    return subject;
  }

  protected createReplaySubject<T>(bufferSize?: number, windowTime?: number): ReplaySubject<T> {
    const subject = new ReplaySubject<T>(bufferSize, windowTime);
    this.subjects.push(subject as Subject<unknown>);
    return subject;
  }

  protected createBehaviorSubject<T>(initialValue: T): BehaviorSubject<T> {
    const subject = new BehaviorSubject<T>(initialValue);
    this.subjects.push(subject as Subject<unknown>);
    return subject;
  }

  public get $(): Observable<this> {
    return merge(
      // skip a burst of initial values from BehaviorSubjects
      ...this.subjects.map((s) => (s instanceof BehaviorSubject ? s.pipe(skip(1)) : s))
    ).pipe(map((_) => this));
  }
}

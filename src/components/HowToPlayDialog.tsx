import { Fragment } from 'react';
import type { HouseSpec } from '../engine/catalog';
import { HouseIllustration } from './HouseIllustration';
import { ArrowRightIcon } from './Icons';
import { ModalDialog } from './ModalDialog';

interface HowToPlayDialogProps {
  open: boolean;
  onClose: () => void;
}

const EXAMPLE_PATH: readonly { house: HouseSpec; change: string }[] = [
  {
    house: { id: 'ex-1', wall: 'Red', roof: 'Pitched', window: 'Round' },
    change: 'Start',
  },
  {
    house: { id: 'ex-2', wall: 'Blue', roof: 'Pitched', window: 'Round' },
    change: 'Wall',
  },
  {
    house: { id: 'ex-3', wall: 'Blue', roof: 'Flat', window: 'Round' },
    change: 'Roof',
  },
  {
    house: { id: 'ex-4', wall: 'Blue', roof: 'Flat', window: 'Wide' },
    change: 'Window',
  },
];

export function HowToPlayDialog({ open, onClose }: HowToPlayDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="How to play"
      titleId="how-to-play-title"
      className="clay-dialog--guide"
    >
      <ol className="guide-rules">
        <li>
          <strong>Tap or drag</strong> 4 adjacent houses (up, down, left, right), then
          press <strong>Check path</strong>.
        </li>
        <li>
          Change <strong>1 feature per step</strong> - <strong>Wall</strong>,{' '}
          <strong>Roof</strong>, and <strong>Window</strong> once each.
        </li>
        <li>
          <strong>Easy</strong> tracks changes as you play. Find all 2 to 4 paths.
          You can trace a path in either direction. It counts once.
        </li>
        <li>
          <strong>Expert</strong> hides the count. Press <strong>Clear</strong> when
          none remain <em>(may be 0)</em>.
        </li>
        <li>
          Clear both modes each day to extend your <strong>streak</strong>.
          A new day starts at midnight in Manila.
        </li>
      </ol>

      <div className="guide-section">
        <h3 className="guide-section__title">Example</h3>
        <div className="guide-example">
          {EXAMPLE_PATH.map((step, index) => (
            <Fragment key={step.house.id}>
              <div className="guide-example__card">
                <HouseIllustration
                  house={step.house}
                  className="guide-example__svg"
                />
                <span
                  className={`guide-example__tag ${index === 0 ? 'guide-example__tag--start' : ''}`}
                >
                  {step.change}
                </span>
              </div>
              {index < EXAMPLE_PATH.length - 1 && (
                <ArrowRightIcon className="guide-example__arrow" />
              )}
            </Fragment>
          ))}
        </div>
      </div>

      <div className="guide-section">
        <h3 className="guide-section__title">Features</h3>
        <dl className="guide-features">
          <div className="guide-features__row">
            <dt>Wall</dt>
            <dd>Red, Blue, Gold</dd>
          </div>
          <div className="guide-features__row">
            <dt>Roof</dt>
            <dd>Pitched, Flat, Dome</dd>
          </div>
          <div className="guide-features__row">
            <dt>Window</dt>
            <dd>Round, Twin, Wide</dd>
          </div>
        </dl>
      </div>
    </ModalDialog>
  );
}

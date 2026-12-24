import {
  DesktopJourneyWaveConnector,
  MobileVerticalConnector,
} from './JourneyConnector';
import { JourneySectionHeader } from './JourneySectionHeader';
import { JourneyStepCard } from './JourneyStepCard';
import { JourneyStepIndicator } from './JourneyStepIndicator';
import { PATHLINE_JOURNEY_STEPS } from './journeyConfig';

export function HowPathlineWorks() {
  return (
    <section
      aria-labelledby="how-pathline-works-heading"
      className="relative overflow-hidden bg-white py-4 lg:py-5"
    >
      <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <JourneySectionHeader headingId="how-pathline-works-heading" />

        {/* Semantic ordered list serving desktop 4-col wave (xl+) and mobile/tablet vertical timeline (< xl) */}
        <div className="relative mt-6">
          <DesktopJourneyWaveConnector />

          {/* Desktop View: 4-column staggered wave */}
          <ol className="mx-auto hidden max-w-[1160px] xl:grid xl:grid-cols-4 xl:items-stretch xl:gap-6">
            {PATHLINE_JOURNEY_STEPS.map((step, index) => {
              const isOffsetDown = index % 2 === 1;
              return (
                <li
                  key={step.id}
                  style={{ transitionDelay: `${index * 60}ms` }}
                  className={`relative z-10 flex flex-col items-center transition-opacity duration-500 motion-reduce:transition-none ${
                    isOffsetDown ? 'xl:pt-7' : 'xl:pt-0'
                  }`}
                >
                  <JourneyStepIndicator stepNumber={step.stepNumber} label={step.label} />
                  <div className="mt-1.5 w-full flex-1">
                    <JourneyStepCard step={step} variant="desktop" />
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Mobile & Tablet View (< xl): Two-column vertical connected timeline */}
          <ol className="mx-auto flex max-w-[740px] flex-col xl:hidden">
            {PATHLINE_JOURNEY_STEPS.map((step, index) => {
              const isLast = index === PATHLINE_JOURNEY_STEPS.length - 1;
              return (
                <li
                  key={step.id}
                  className={`relative flex items-stretch gap-3 sm:gap-5 ${
                    isLast ? '' : 'pb-4 sm:pb-5'
                  }`}
                >
                  {/* Left Timeline Column */}
                  <div className="relative flex w-[58px] shrink-0 flex-col items-center pt-1 sm:w-[74px]">
                    <JourneyStepIndicator
                      stepNumber={step.stepNumber}
                      label={step.label}
                      compact
                    />
                    <MobileVerticalConnector isLast={isLast} />
                  </div>

                  {/* Subtle horizontal connector node linking indicator to card */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none mt-[20px] hidden h-[2px] w-3 shrink-0 rounded-full bg-gradient-to-r from-[#D5A442] to-[#E7DCC1] sm:block"
                  />

                  {/* Right Content Card */}
                  <div className="min-w-0 flex-1">
                    <JourneyStepCard step={step} variant="timeline" />
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

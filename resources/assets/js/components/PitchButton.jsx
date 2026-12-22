import React, { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import ButtonV2 from './inputs/ButtonV2';
import { loaded, start } from 'tone';
import Icon from './Icon';

import classNames from '../classNames';

const CHARGE_DURATION = 600;
const CHARGE_CIRCLE_RADIUS = 44;
const CHARGE_CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CHARGE_CIRCLE_RADIUS;
const RELEASE_EVENTS = ['mouseup', 'touchend', 'touchcancel'];

const PitchButton = ({
	instrument,
	note,
	octave = 4,
	withIcon = true,
	colour = 'primary',
	theme = 'light',
	size = 'md',
	className,
	labelClassName = 'w-4',
	...props
}) => {
	const chargeFeatureEnabled = Boolean(usePage().props.pitchChargeEnabled);
	const pitch = (note.length > 1 ? note.slice(0, 2) : note) + octave.toString();
	const chargeTimeoutRef = useRef(null);
	const releaseHandlerRef = useRef(null);
	const activeInstrumentRef = useRef(null);
	const [chargeState, setChargeState] = useState('idle');

	async function startPitch(handleRelease) {
		await start();
		await loaded();
		if (releaseHandlerRef.current !== handleRelease) {
			return;
		}
		instrument.instrument.triggerAttack(pitch);
		activeInstrumentRef.current = instrument.instrument;
	}

	function cleanupPitch(handleRelease = releaseHandlerRef.current) {
		if (handleRelease) {
			RELEASE_EVENTS.forEach((eventName) => document.removeEventListener(eventName, handleRelease));
		}
		if (releaseHandlerRef.current !== handleRelease) {
			return;
		}
		releaseHandlerRef.current = null;
		if (chargeTimeoutRef.current !== null) {
			window.clearTimeout(chargeTimeoutRef.current);
			chargeTimeoutRef.current = null;
		}
		setChargeState('idle');
		activeInstrumentRef.current?.triggerRelease();
		activeInstrumentRef.current = null;
	}

	useEffect(() => () => cleanupPitch(), []);

	function play(e) {
		e.stopPropagation();
		e.preventDefault();
		if (releaseHandlerRef.current) {
			return;
		}

		function handleRelease(evt) {
			evt?.stopPropagation();
			evt?.preventDefault();
			cleanupPitch(handleRelease);
		}

		releaseHandlerRef.current = handleRelease;
		RELEASE_EVENTS.forEach((eventName) => document.addEventListener(eventName, handleRelease));
		setChargeState(chargeFeatureEnabled ? 'charging' : 'idle');
		if (!chargeFeatureEnabled) {
			void startPitch(handleRelease);
			return;
		}

		chargeTimeoutRef.current = window.setTimeout(() => {
			if (releaseHandlerRef.current !== handleRelease) {
				return;
			}
			chargeTimeoutRef.current = null;
			setChargeState('charged');
			void startPitch(handleRelease);
		}, CHARGE_DURATION);
	}

	function stop(e) {
		e.stopPropagation();
		e.preventDefault();
		releaseHandlerRef.current?.(e);
	}

	return (
		<ButtonV2
			onMouseDown={play}
			onMouseUp={stop}
			onTouchStart={play}
			onTouchEnd={stop}
			intent={colour}
			theme={theme}
			size={size}
			className={classNames('relative', className)}
			{...props}
		>
			{chargeFeatureEnabled && (
				<svg
					aria-hidden="true"
					className="pointer-events-none absolute left-1/2 top-1/2 z-10 aspect-square -translate-x-1/2 -translate-y-1/2"
					style={{ width: 'max(calc(100% + 1.5rem), 4rem)' }}
					viewBox="0 0 100 100"
				>
					<circle
						cx="50"
						cy="50"
						r={CHARGE_CIRCLE_RADIUS}
						fill="none"
						stroke="#8b5cf6"
						strokeWidth="5"
						opacity={chargeState !== 'idle' ? 0.25 : 0}
					/>
					<circle
						cx="50"
						cy="50"
						r={CHARGE_CIRCLE_RADIUS}
						fill="none"
						stroke="#8b5cf6"
						strokeDasharray={CHARGE_CIRCLE_CIRCUMFERENCE}
						strokeDashoffset={chargeState !== 'idle' ? 0 : CHARGE_CIRCLE_CIRCUMFERENCE}
						strokeLinecap="round"
						strokeWidth="5"
						style={{
							opacity: chargeState !== 'idle' ? 1 : 0,
							transition: chargeState === 'charging' ? `stroke-dashoffset ${CHARGE_DURATION}ms linear` : 'none',
						}}
						transform="rotate(-90 50 50)"
					/>
				</svg>
			)}
			{withIcon && <span className="relative z-20"><Icon icon="play" /></span>}
			<span className={classNames('relative z-20', labelClassName)}>{note}</span>
		</ButtonV2>
	);
};

export default PitchButton;

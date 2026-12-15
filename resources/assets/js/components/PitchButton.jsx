import React, { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import ButtonV2 from './inputs/ButtonV2';
import { loaded, start } from 'tone';
import Icon from './Icon';

import classNames from '../classNames';

const CHARGE_DURATION = 600;
const CHARGE_CIRCLE_RADIUS = 44;
const CHARGE_CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CHARGE_CIRCLE_RADIUS;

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
	const chargeFeatureEnabled = usePage().props.pitchChargeEnabled ?? false;
	const pitch = (note.length > 1 ? note.slice(0, 2) : note) + octave.toString();
	const chargeTimeoutRef = useRef(null);
	const releaseHandlerRef = useRef(null);
	const activeInstrumentRef = useRef(null);
	const [isCharging, setIsCharging] = useState(false);
	const [isCharged, setIsCharged] = useState(false);

	async function startPitch(handleRelease) {
		await start();
		await loaded();
		if (releaseHandlerRef.current !== handleRelease) {
			return;
		}
		instrument.instrument.triggerAttack(pitch);
		activeInstrumentRef.current = instrument.instrument;
	}

	useEffect(() => () => {
		if (chargeTimeoutRef.current !== null) {
			window.clearTimeout(chargeTimeoutRef.current);
		}
		if (releaseHandlerRef.current) {
			document.removeEventListener('mouseup', releaseHandlerRef.current);
			document.removeEventListener('touchend', releaseHandlerRef.current);
			document.removeEventListener('touchcancel', releaseHandlerRef.current);
		}
		releaseHandlerRef.current = null;
		activeInstrumentRef.current?.triggerRelease();
		activeInstrumentRef.current = null;
	}, []);

	function play(e) {
		e.stopPropagation();
		e.preventDefault();
		if (releaseHandlerRef.current) {
			return;
		}

		function handleRelease(evt) {
			evt?.stopPropagation();
			evt?.preventDefault();
			document.removeEventListener('mouseup', handleRelease);
			document.removeEventListener('touchend', handleRelease);
			document.removeEventListener('touchcancel', handleRelease);
			if (releaseHandlerRef.current !== handleRelease) {
				return;
			}
			releaseHandlerRef.current = null;
			if (chargeTimeoutRef.current !== null) {
				window.clearTimeout(chargeTimeoutRef.current);
				chargeTimeoutRef.current = null;
			}
			setIsCharging(false);
			setIsCharged(false);
			activeInstrumentRef.current?.triggerRelease();
			activeInstrumentRef.current = null;
		}

		releaseHandlerRef.current = handleRelease;
		document.addEventListener('mouseup', handleRelease);
		document.addEventListener('touchend', handleRelease);
		document.addEventListener('touchcancel', handleRelease);
		setIsCharging(chargeFeatureEnabled);
		if (!chargeFeatureEnabled) {
			startPitch(handleRelease);
			return;
		}

		chargeTimeoutRef.current = window.setTimeout(async () => {
			if (releaseHandlerRef.current !== handleRelease) {
				return;
			}
			chargeTimeoutRef.current = null;
			setIsCharging(false);
			setIsCharged(true);
			await startPitch(handleRelease);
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
						opacity={isCharging || isCharged ? 0.25 : 0}
					/>
					<circle
						cx="50"
						cy="50"
						r={CHARGE_CIRCLE_RADIUS}
						fill="none"
						stroke="#8b5cf6"
						strokeDasharray={CHARGE_CIRCLE_CIRCUMFERENCE}
						strokeDashoffset={isCharging || isCharged ? 0 : CHARGE_CIRCLE_CIRCUMFERENCE}
						strokeLinecap="round"
						strokeWidth="5"
						style={{
							opacity: isCharging || isCharged ? 1 : 0,
							transition: isCharging ? `stroke-dashoffset ${CHARGE_DURATION}ms linear` : 'none',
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

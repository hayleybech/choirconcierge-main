import React from 'react';
import Icon from '../../components/Icon';
import { tailwindColours } from '../../components/inputs/ColourPicker';

const ChannelName = ({ name, colour = 'blue' }) => {
	const colourClassName = tailwindColours[colour]?.text ?? tailwindColours.blue.text;

	return (
		<span className="inline-flex items-center font-medium">
			<span className="inline-flex items-center gap-0.5 font-bold">
				<Icon icon="hashtag" className={colourClassName}>
					#
				</Icon>
				<span className="text-gray-800">{name}</span>
			</span>
		</span>
	);
};

export default ChannelName;

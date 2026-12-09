import React from 'react';
import { Link } from '@inertiajs/react';
import Icon from '../../../components/Icon';
import useRoute from '../../../hooks/useRoute';

const attachableTypes = {
	song: {
		icon: 'music',
		label: 'Song',
		routeName: 'songs.show',
		routeParameter: 'song',
	},
	event: {
		icon: 'calendar',
		label: 'Event',
		routeName: 'events.show',
		routeParameter: 'event',
	},
};

const TopicAttachable = ({ attachable, linked = false, className = '', iconClassName = '' }) => {
	const { route } = useRoute();

	if (!attachable) {
		return null;
	}

	const type = attachableTypes[attachable.type];

	if (!type) {
		return null;
	}

	const content = (
		<>
			<span role="img" aria-label={type.label}>
				<Icon icon={type.icon} className={`shrink-0 ${iconClassName}`} />
			</span>
			<span>{attachable.title}</span>
		</>
	);
	const wrapperClassName = `inline-flex items-center gap-1 ${className}`;

	if (!linked) {
		return <span className={wrapperClassName}>{content}</span>;
	}

	const href = route(type.routeName, { [type.routeParameter]: attachable.id });

	return (
		<Link href={href} className={wrapperClassName}>
			{content}
		</Link>
	);
};

export default TopicAttachable;

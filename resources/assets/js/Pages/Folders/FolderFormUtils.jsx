import React from 'react';
import SingerStatus from '../../SingerStatus';
import SingerStatusTag from '../../components/SingerStatusTag';

export function toSingerSelectOptions(singers) {
	return (
		singers?.map(singer => ({
			value: singer.id,
			label: singer.name,
			name: singer.name,
			avatarUrl: singer.avatar_url,
			email: singer.email,
			roles: singer.membership?.roles ?? [],
		})) ?? null
	);
}

export function renderSingerStatusOption(status) {
	return <SingerStatusTag status={new SingerStatus(status.slug)} withLabel />;
}

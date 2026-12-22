import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import Button from '../../components/inputs/ButtonV2';
import Form from '../../components/Form';
import FormFooter from '../../components/FormFooter';
import FormWrapper from '../../components/FormWrapper';
import FormTabs, { FormTabPanel } from '../../components/FormTabs';
import useRoute from '../../hooks/useRoute';
import SongFormDetails from './SongFormDetails';
import SongFormTargeting from './SongFormTargeting';

const SongForm = ({
	categories,
	statuses,
	pitches,
	song,
	ensembles,
	roles = [],
	voiceParts = [],
	singerStatuses = [],
}) => {
	const { route } = useRoute();
	const [activeTab, setActiveTab] = useState('details');
	const tabs = [
		{ id: 'details', label: 'Details' },
		{ id: 'targeting', label: 'Member Targeting' },
	];

	const { data, setData, post, put, processing, errors } = useForm({
		title: song?.title ?? '',
		description: song?.description ?? '',
		categories: song?.categories.map(category => category.id) ?? [],
		ensembles: song?.ensembles.map(ensemble => ensemble.id) ?? [],
		member_singer_ids: song?.member_users?.map(singer => singer.id) ?? [],
		member_role_ids: song?.member_roles?.map(role => role.id) ?? [],
		member_voice_part_ids: song?.member_voice_parts?.map(voicePart => voicePart.id) ?? [],
		member_singer_statuses: song?.member_singer_statuses?.map(status => status.memberable_id) ?? [],
		status: song?.status.id ?? null,
		pitch_blown: song?.pitch_blown ?? 0,
		...(song ? { send_notification: false, notification_message: '' } : { send_notification: true }),
	});

	function submit(e) {
		e.preventDefault();
		const options = {
			onError: validationErrors =>
				setActiveTab(
					Object.keys(validationErrors).some(
						field => field.startsWith('ensembles') || field.startsWith('member_')
					)
						? 'targeting'
						: 'details'
				),
		};

		song ? put(route('songs.update', { song }), options) : post(route('songs.store'), options);
	}

	return (
		<FormWrapper>
			<Form onSubmit={submit}>
				<FormTabs tabs={tabs} activeTab={activeTab} setActiveTab={setActiveTab}>
					<FormTabPanel>
						<SongFormDetails
							data={data}
							setData={setData}
							errors={errors}
							song={song}
							categories={categories}
							statuses={statuses}
							pitches={pitches}
						/>
					</FormTabPanel>
					<FormTabPanel>
						<SongFormTargeting
							data={data}
							setData={setData}
							errors={errors}
							song={song}
							ensembles={ensembles}
							roles={roles}
							voiceParts={voiceParts}
							singerStatuses={singerStatuses}
						/>
					</FormTabPanel>
				</FormTabs>

				<FormFooter>
					<ButtonLink href={song ? route('songs.show', { song }) : route('songs.index')}>Cancel</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						Save
					</Button>
				</FormFooter>
			</Form>
		</FormWrapper>
	);
};

export default SongForm;

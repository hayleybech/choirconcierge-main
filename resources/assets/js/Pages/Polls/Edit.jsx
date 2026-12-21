import React, { useState } from 'react';
import TenantLayout from '../../Layouts/TenantLayout';
import AppHead from '../../components/AppHead';
import {
	PageHeader,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderTitleRow,
	PageHeaderTitle,
} from '../../components/PageHeader/PageHeader';
import PageTopBar, { PageTopNavigation } from '../../components/PageTopBar';
import useRoute from '../../hooks/useRoute';
import { useForm } from '@inertiajs/react';
import TextInput from '../../components/inputs/TextInput';
import Button from '../../components/inputs/ButtonV2';
import FormWrapper from '../../components/FormWrapper';
import Form from '../../components/Form';
import FormSection from '../../components/FormSection';
import FormFooter from '../../components/FormFooter';
import Label from '../../components/inputs/Label';
import CheckboxWithLabel from '../../components/inputs/CheckboxWithLabel';
import Icon from '../../components/Icon';
import DateCalendarInput from '../../components/inputs/DateCalendarInput';
import TimeInput from '../../components/inputs/Time';
import { DateTime } from 'luxon';
import Help from '../../components/inputs/Help';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import RichTextInput from '../../components/inputs/RichTextInput';
import Badge from '../../components/Badge';
import TargetingPreview from '../../components/TargetingPreview';
import VoicePartTag from '../../components/VoicePartTag';
import Error from '../../components/inputs/Error';
import SingerSelect from '../../components/inputs/SingerSelect';

const Edit = ({ poll, ensembles = [], roles = [], voiceParts = [], setSidebarOpen }) => {
	const { route } = useRoute();
	const [activeTab, setActiveTab] = useState('details');
	const tabs = [
		['details', 'Details'],
		['targeting', 'Member Targeting'],
	];
	const { data, setData, post, processing, errors, transform } = useForm({
		title: poll.title || '',
		description: poll.description || '',
		can_vote_multiple: !!poll.can_vote_multiple,
		close_at: poll.close_at ? DateTime.fromISO(poll.close_at) : null,
		options: (poll.options || []).map(o => o.label),
		option_ids: (poll.options || []).map(o => o.id),
		ensemble_ids: (poll.ensembles || []).map(ensemble => ensemble.id),
		member_singer_ids: poll.member_singer_ids ?? poll.member_users?.map(singer => singer.id) ?? [],
		member_role_ids: poll.member_role_ids ?? poll.member_roles?.map(role => role.id) ?? [],
		member_voice_part_ids:
			poll.member_voice_part_ids ?? poll.member_voice_parts?.map(voicePart => voicePart.id) ?? [],
	});
	const previewUrl = route('member-targeting.preview');

	const rawDateFormat = 'yyyy-MM-dd HH:mm:ss';

	transform(data => ({
		...data,
		close_at: data.close_at ? data.close_at.toFormat(rawDateFormat) : null,
		_method: 'PUT',
	}));

	const updateOption = (index, value) => {
		const next = [...data.options];
		next[index] = value;
		setData('options', next);
	};

	const addOption = () => {
		setData('options', [...data.options, '']);
		setData('option_ids', [...data.option_ids, null]);
	};
	const removeOption = idx => {
		setData(
			'options',
			data.options.filter((_, i) => i !== idx)
		);
		setData(
			'option_ids',
			data.option_ids.filter((_, i) => i !== idx)
		);
	};

	function setCloseAtDate(value) {
		const date = DateTime.fromJSDate(value);
		const target = data.close_at ?? DateTime.now().set({ hour: 23, minute: 59, second: 59 });
		setData(
			'close_at',
			target.set({
				year: date.year,
				month: date.month,
				day: date.day,
			})
		);
	}

	function setCloseAtTime(value) {
		const time = DateTime.fromISO(value);
		const target = data.close_at ?? DateTime.now();
		setData(
			'close_at',
			target.set({
				hour: time.hour,
				minute: time.minute,
				second: 0,
			})
		);
	}

	const submit = e => {
		e.preventDefault();
		post(route('polls.update', { poll: poll.id }), {
			onError: validationErrors =>
				setActiveTab(
					Object.keys(validationErrors).some(
						field => field.startsWith('ensemble_ids') || field.startsWith('member_')
					)
						? 'targeting'
						: 'details'
				),
		});
	};

	const breadcrumbs = [
		{ name: 'Polls', url: route('polls.index') },
		{ name: poll.title, url: route('polls.show', { poll: poll.id }) },
		{ name: 'Edit Poll', url: route('polls.edit', { poll: poll.id }) },
	];

	return (
		<>
			<AppHead title={`Edit ${poll.title}`} />
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation breadcrumbs={breadcrumbs}></PageTopNavigation>
			</PageTopBar>
			<PageHeader>
				<PageHeaderContent>
					<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
					<PageHeaderTitleRow>
						<PageHeaderTitle>
							<Icon icon="poll" type="solid" className="mr-2" />
							Edit Poll
						</PageHeaderTitle>
					</PageHeaderTitleRow>
				</PageHeaderContent>
			</PageHeader>

			<FormWrapper>
				<Form onSubmit={submit}>
					<nav
						className="mb-6 flex w-full border-b border-gray-200"
						aria-label="Poll form tabs"
						role="tablist"
					>
						{tabs.map(([tab, label]) => (
							<button
								key={tab}
								type="button"
								role="tab"
								id={`poll-form-tab-${tab}`}
								aria-controls={`poll-form-panel-${tab}`}
								className={`flex-1 cursor-pointer border-b-2 px-3 py-3 text-sm font-medium ${
									activeTab === tab
										? 'border-purple-600 text-purple-600'
										: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
								}`}
								aria-selected={activeTab === tab}
								onClick={() => setActiveTab(tab)}
							>
								{label}
							</button>
						))}
					</nav>
					<div
						role="tabpanel"
						id="poll-form-panel-details"
						aria-labelledby="poll-form-tab-details"
						className={activeTab === 'details' ? '' : 'hidden'}
					>
						<FormSection title="Poll Details">
							<div className="sm:col-span-6">
								<Label forInput="title">Title</Label>
								<TextInput
									name="title"
									value={data.title}
									updateFn={v => setData('title', v)}
									hasErrors={!!errors.title}
								/>
								{errors.title && <p className="text-sm text-red-600 mt-1">{errors.title}</p>}
							</div>

							<div className="sm:col-span-6">
								<Label forInput="description">Description</Label>
								<RichTextInput
									max={1000}
									value={data.description}
									updateFn={v => setData('description', v)}
									hasErrors={!!errors.description}
								/>
								{errors.description && (
									<p className="text-sm text-red-600 mt-1">{errors.description}</p>
								)}
							</div>

							<div className="sm:col-span-4 relative z-20">
								<Label forInput="close_at">Deadline (optional)</Label>
								<DateCalendarInput
									name="close_at"
									value={data.close_at}
									startMonth={new Date(new Date().getFullYear(), 0)}
									endMonth={new Date(new Date().getFullYear() + 1, 11)}
									updateFn={setCloseAtDate}
									hasErrors={!!errors.close_at}
								/>
								{errors.close_at && <p className="text-sm text-red-600 mt-1">{errors.close_at}</p>}
								{data.close_at && (
									<Help>Will close at {data.close_at.toLocaleString(DateTime.DATETIME_MED)}</Help>
								)}
							</div>

							<div className="sm:col-span-2">
								<Label forInput="close_at_time">Time</Label>
								<TimeInput
									name="close_at_time"
									value={data.close_at?.toLocaleString(DateTime.TIME_24_SIMPLE) ?? null}
									updateFn={setCloseAtTime}
									disabled={!data.close_at}
								/>
							</div>

							<div className="sm:col-span-6">
								<CheckboxWithLabel
									label="Allow multiple selections"
									id="can_vote_multiple"
									name="can_vote_multiple"
									checked={!!data.can_vote_multiple}
									onChange={e => setData('can_vote_multiple', e.target.checked)}
								/>
							</div>

							<div className="sm:col-span-6 text-sm">
								<CheckboxWithLabel
									label="Anonymous voting"
									id="is_anonymous"
									name="is_anonymous"
									checked={!!poll.is_anonymous}
									disabled
								/>
								<Help>This setting cannot be changed after creation.</Help>
							</div>
						</FormSection>
						<FormSection title="Options">
							<div className="sm:col-span-6">
								<div className="space-y-3">
									{data.options.map((opt, idx) => (
										<div key={idx} className="flex items-center gap-2">
											<TextInput
												name={`option-${idx}`}
												value={opt}
												updateFn={v => updateOption(idx, v)}
												wrapperClasses="flex-1"
												placeholder={`Option ${idx + 1}`}
												hasErrors={!!errors[`options.${idx}`]}
											/>
											<Button
												type="button"
												intent="danger"
												weight="outline"
												size="md"
												onClick={() => removeOption(idx)}
												disabled={data.options.length <= 1}
											>
												<Icon icon="trash" mr />
												Remove
											</Button>
										</div>
									))}
									<Button
										type="button"
										intent="secondary"
										weight="solid"
										size="md"
										onClick={addOption}
									>
										<Icon icon="plus" mr />
										Add Option
									</Button>
								</div>
								{errors.options && <p className="text-sm text-red-600 mt-1">{errors.options}</p>}
							</div>
						</FormSection>
					</div>
					<div
						role="tabpanel"
						id="poll-form-panel-targeting"
						aria-labelledby="poll-form-tab-targeting"
						className={activeTab === 'targeting' ? 'space-y-8' : 'hidden'}
					>
						{ensembles.length > 1 && (
							<fieldset className="bg-purple-100 border border-purple-700 p-4 rounded sm:col-span-6">
								<legend className="text-base font-medium text-purple-600 contents">
									Ensemble Filter
								</legend>
								<Help>
									<div className="text-purple-700">
										Optional: If selected, only active members in these ensembles who also match the
										targeting criteria can view this poll. With no ensembles selected, there is no
										ensemble restriction.
									</div>
								</Help>
								<CheckboxGroup
									name="ensemble_ids"
									options={ensembles.map(ensemble => ({ id: ensemble.id, name: ensemble.name }))}
									value={data.ensemble_ids}
									updateFn={value => setData('ensemble_ids', value)}
								/>
								{(errors.ensemble_ids || errors['ensemble_ids.0']) && (
									<Error>{errors.ensemble_ids || errors['ensemble_ids.0']}</Error>
								)}
							</fieldset>
						)}
						<div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-6 sm:gap-y-6 lg:grid-cols-7">
							<div className="space-y-4 sm:col-span-6 lg:col-span-4">
								<div>
									<h3 className="text-lg font-medium leading-6 text-gray-900">Member Targeting</h3>
									<p className="mt-1 text-sm text-gray-500">
										Choose specific singers, roles, and voice parts who can view this poll. Matching
										selections are combined; if none are selected, all active members are eligible.
									</p>
								</div>
								<div>
									<Label label="Specific Singers" />
									<SingerSelect
										ariaLabel="Specific singers"
										multiple
										defaultValue={toSingerSelectOptions(poll.member_users ?? [])}
										updateFn={value => setData('member_singer_ids', value)}
									/>
									{(errors.member_singer_ids || errors['member_singer_ids.0']) && (
										<Error>{errors.member_singer_ids || errors['member_singer_ids.0']}</Error>
									)}
								</div>
								<fieldset>
									<legend className="text-base font-medium text-gray-900">Roles</legend>
									<Help>Active Members only</Help>
									<CheckboxGroup
										name="member_role_ids"
										options={roles}
										value={data.member_role_ids}
										updateFn={value => setData('member_role_ids', value)}
										renderOption={role => <Badge>{role.name}</Badge>}
									/>
									{(errors.member_role_ids || errors['member_role_ids.0']) && (
										<Error>{errors.member_role_ids || errors['member_role_ids.0']}</Error>
									)}
								</fieldset>
								<fieldset>
									<legend className="text-base font-medium text-gray-900">Voice Parts</legend>
									<Help>Active Members only</Help>
									<CheckboxGroup
										name="member_voice_part_ids"
										options={voiceParts.map(voicePart => ({
											id: voicePart.id,
											name: voicePart.title,
											colour: voicePart.colour,
										}))}
										value={data.member_voice_part_ids}
										updateFn={value => setData('member_voice_part_ids', value)}
										renderOption={voicePart => (
											<VoicePartTag title={voicePart.name} colour={voicePart.colour} />
										)}
									/>
									{(errors.member_voice_part_ids || errors['member_voice_part_ids.0']) && (
										<Error>
											{errors.member_voice_part_ids || errors['member_voice_part_ids.0']}
										</Error>
									)}
								</fieldset>
							</div>
							<TargetingPreview
								className="space-y-4 sm:col-span-6 lg:col-span-3"
								previewUrl={previewUrl}
								description="Members matching the current member targets and ensemble filter."
								requestData={{
									audience_type: 'poll_members',
									singer_ids: data.member_singer_ids,
									role_ids: data.member_role_ids,
									voice_part_ids: data.member_voice_part_ids,
									ensemble_ids: data.ensemble_ids,
								}}
							/>
						</div>
					</div>
					<FormFooter>
						<Button href={route('polls.index')}>Cancel</Button>
						<Button type="submit" intent="primary" weight="solid" className="ml-3" disabled={processing}>
							Save
						</Button>
					</FormFooter>
				</Form>
			</FormWrapper>
		</>
	);
};

function toSingerSelectOptions(singers) {
	return singers.map(singer => ({
		value: singer.id,
		label: singer.name,
		name: singer.name,
		avatarUrl: singer.avatar_url,
		email: singer.email,
		roles: singer.membership?.roles ?? [],
	}));
}

Edit.layout = page => <TenantLayout children={page} />;

export default Edit;

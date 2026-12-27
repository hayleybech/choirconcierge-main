import React from 'react';
import FormSection from '../../components/FormSection';
import Label from '../../components/inputs/Label';
import TextInput from '../../components/inputs/TextInput';
import Error from '../../components/inputs/Error';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import RadioGroup from '../../components/inputs/RadioGroup';
import Help from '../../components/inputs/Help';
import Select from '../../components/inputs/Select';
import CheckboxWithLabel from '../../components/inputs/CheckboxWithLabel';
import SongStatus from '../../SongStatus';
import RichTextInput from '../../components/inputs/RichTextInput';
import TextareaInput from '../../components/inputs/TextareaInput';
import Badge from '../../components/Badge';

const SongFormDetails = ({ data, setData, errors, song, categories, statuses, pitches }) => (
	<>
		<FormSection title="Song Details">
			<div className="sm:col-span-6">
				<Label label="Song Title" forInput="title" />
				<TextInput
					name="title"
					value={data.title}
					updateFn={value => setData('title', value)}
					hasErrors={!!errors.title}
				/>
				{errors.title && <Error>{errors.title}</Error>}
			</div>
			<div className="sm:col-span-6">
				<Label label="Description" forInput="description" />
				<RichTextInput
					value={data.description}
					updateFn={value => setData(data => ({ ...data, description: value }))}
				/>
				{errors.description && <Error>{errors.description}</Error>}
			</div>
			<div className="sm:col-span-6">
				<Label label="Category" forInput="categories" />
				<CheckboxGroup
					name="categories"
					options={categories.map(category => ({ id: category.id, name: category.title }))}
					value={data.categories}
					updateFn={value => setData('categories', value)}
					renderOption={category => <Badge>{category.name}</Badge>}
				/>
			</div>
			<div className="sm:col-span-6">
				<RadioGroup
					label={<Label label="Song Status" />}
					options={statuses.map(status => ({
						id: status.id,
						name: SongStatus.statuses[status.slug].title,
						textColour: SongStatus.statuses[status.slug].textColour,
						colour: SongStatus.statuses[status.slug].textColour,
						icon: SongStatus.statuses[status.slug].icon,
					}))}
					selected={data.status}
					setSelected={value => setData('status', value)}
				/>
				<Help>Songs are hidden from general members when they are "Pending".</Help>
				{errors.status && <Error>{errors.status}</Error>}
			</div>
			<div className="sm:col-span-6">
				<Label label="Pitch Blown" forInput="pitch_blown" />
				<Select
					name="pitch_blown"
					options={Object.entries(pitches)
						.sort((a, b) => parseFloat(String(a[0])) - parseFloat(String(b[0])))
						.map(([key, pitch]) => ({ key, label: pitch }))}
					value={data.pitch_blown}
					updateFn={value => setData('pitch_blown', value)}
				/>
			</div>
		</FormSection>
		<FormSection title="Notifications">
			<CheckboxWithLabel
				label={
					song
						? 'Send "Song Updated" notification to singers?'
						: 'Send "Song Uploaded" notification to singers?'
				}
				id="send_notification"
				name="send_notification"
				value={true}
				checked={data.send_notification}
				onChange={e => setData('send_notification', e.target.checked)}
				className="mr-8 mb-4"
			/>
			{song && data.send_notification && (
				<div className="sm:col-span-6">
					<Label label="Message (optional)" forInput="notification_message" />
					<TextareaInput
						name="notification_message"
						value={data.notification_message}
						updateFn={value => setData('notification_message', value)}
					/>
				</div>
			)}
		</FormSection>
	</>
);

export default SongFormDetails;

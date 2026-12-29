import { documentFile } from './documentFile.web';
import { showAlert } from './showAlert.web';

const disk = new Map<string, string>();
const ask = jest.fn();

beforeEach(() => {
  disk.clear();
  ask.mockReset();
  window.desktop = {
    documents: {
      exists: (name) => disk.has(name),
      read: (name) => disk.get(name)!,
      write: (name, content) => void disk.set(name, content),
      replace: (name, replacedName) => {
        disk.set(replacedName, disk.get(name)!);
        disk.delete(name);
      },
    },
    ask,
  };
});

test('keeps files on the computer', async () => {
  const file = documentFile('a.json');
  expect(file.exists).toBe(false);
  file.writeSync('1');
  expect(file.exists).toBe(true);
  expect(file.textSync()).toBe('1');
  await file.write('2');
  expect(await file.text()).toBe('2');
});

test('replaces one file with another', () => {
  documentFile('a.json').writeSync('old');
  documentFile('a.new.json').writeSync('new');
  documentFile('a.new.json').moveSync(documentFile('a.json'));
  expect([...disk]).toEqual([['a.json', 'new']]);
});

describe('a dialog', () => {
  const onDelete = jest.fn();
  const buttons = [
    { text: 'Delete', onPress: onDelete },
    { text: 'Cancel', style: 'cancel' as const },
  ];

  test('does what the pressed button says', async () => {
    ask.mockResolvedValue(0);
    await showAlert('Delete?', 'Really.', buttons);
    expect(ask).toHaveBeenCalledWith({
      title: 'Delete?',
      message: 'Really.',
      buttons: ['Delete', 'Cancel'],
      cancelId: 1,
    });
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  test('does nothing when it is cancelled', async () => {
    onDelete.mockReset();
    ask.mockResolvedValue(1);
    await showAlert('Delete?', 'Really.', buttons);
    expect(onDelete).not.toHaveBeenCalled();
  });

  test('has one button if none are given', async () => {
    ask.mockResolvedValue(0);
    await showAlert('Could not save', 'Is the storage full?');
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ buttons: ['OK'], cancelId: 0 }));
  });
});

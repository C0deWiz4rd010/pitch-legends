import * as THREE from 'three';
import { TutorialController, lessonById, lessonTeams } from '../../core/football/tutorial';
import { ArcadeMatch } from '../../core/services/arcade-match';
import { DrillMarkers } from './drill-markers';

describe('Marks of a drill', () => {
  it('lays the ring of a man under the figure that is drawn and leaves circles where they are', () => {
    const scene = new THREE.Scene(), markers = new DrillMarkers(scene);
    markers.update([{ x: 60, y: 30, done: false, kind: 'man', id: 'nine' }, { x: 70, y: 40, done: false, kind: 'zone', radius: 3 }, { x: 50, y: 20, done: false, kind: 'man', id: 'gone' }], 1);
    const spots = () => scene.children.map(({ position }) => [position.x, position.z]);
    expect(spots()).toEqual([[7.5, -4], [17.5, 6], [-2.5, -14]]);
    markers.follow((id) => id === 'nine' ? new THREE.Vector3(7.9, 0, -3.6) : undefined);
    expect(spots()).toEqual([[7.9, -3.6], [17.5, 6], [-2.5, -14]]);
  });

  it('knows in the lessons whose ring it is', () => {
    const lesson = lessonById('pass')!, { home, away } = lessonTeams(lesson), match = new ArcadeMatch(home, away, home.id), drill = new TutorialController(lesson, match);
    drill.start();
    const man = drill.markers().find((marker) => marker.kind === 'man')!, actor = match.actors.find((entry) => entry.player.id === man.id)!;
    expect([actor.x, actor.y]).toEqual([man.x, man.y]);
  });
});

'use strict';
/* What real classes teach, and which parts of this body answer to it.
   Course order and unit names come from comparing public outlines (HANDOFF/CURRICULUM.md); no course text is copied.
   ITEMS: 'Name|also|parts|fact'. parts is a pattern for part names; several parts can make one thing (deltoid has three).
   A leading + marks something only some classes ask for. Muscle actions come from the app's own facts unless a fact is given.
   `out` lists what a class covers here that this app does not teach. Say it plainly: a student must not find out in the exam. */
const COURSE_SETS={
  axial:['bone',`Frontal bone||^frontal bone$
Parietal bone||^(left|right) parietal bone$
Temporal bone||^(left|right) temporal bone$
Occipital bone||^occipital bone$
Sphenoid bone|sphenoid|^sphenoid bone$
Ethmoid bone|ethmoid|^ethmoid$
Mandible|lower jaw|^mandible$
Maxilla|upper jaw|^(left|right) maxilla$
Zygomatic bone|cheekbone; zygomatic|^(left|right) zygomatic bone$
Nasal bone||^(left|right) nasal bone$
+Lacrimal bone||^(left|right) lacrimal bone$
+Vomer||^vomer$
Hyoid bone|hyoid|^hyoid bone$
Atlas (C1)|atlas; c1|^atlas$|Holds up the skull and lets the head nod
Axis (C2)|axis; c2|^axis$|Its dens lets the head turn from side to side
Cervical vertebrae|cervical spine|^(atlas|axis|.* cervical vertebra)$
Thoracic vertebrae|thoracic spine|thoracic vertebra$
Lumbar vertebrae|lumbar spine|lumbar vertebra$
Sacrum||^sacrum$
Ribs|rib|\\brib$
Manubrium||^manubrium$
Body of sternum|sternum|^body of sternum$
Xiphoid process|xiphoid|^xiphoid process$`],
  limbs:['bone',`Clavicle|collarbone|^(left|right) clavicle$
Scapula|shoulder blade|^(left|right) scapula$
Humerus||^(left|right) humerus$
Radius||^(left|right) radius$
Ulna||^(left|right) ulna$
Carpals|carpal bones; wrist bones|^(left|right) (scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate)$
Metacarpals|metacarpal bones|metacarpal bone$
Phalanges of the hand|phalanges; phalanx|phalanx of (left|right) .*(finger|thumb)$
Hip bone|os coxae; coxal bone; ilium; ischium; pubis|^(left|right) hip bone$
Femur|thigh bone|^(left|right) femur$
Patella|kneecap|^(left|right) patella$
Tibia|shin bone|^(left|right) tibia$
Fibula||^(left|right) fibula$
Tarsals|tarsal bones|^(left|right) (calcaneus|talus|cuboid bone|.* cuneiform bone)$|^navicular bone
Calcaneus|heel bone|^(left|right) calcaneus$
Talus||^(left|right) talus$
Metatarsals|metatarsal bones|metatarsal bone$
Phalanges of the foot||phalanx of (left|right) .*toe$
+Scaphoid||^(left|right) scaphoid$
+Lunate||^(left|right) lunate$
+Pisiform||^(left|right) pisiform$
+Hamate||^(left|right) hamate$
+Capitate||^(left|right) capitate$
+Trapezium||^(left|right) trapezium$
+Trapezoid||^(left|right) trapezoid$
+Triquetrum|triquetral|^(left|right) triquetral$
+Navicular||^navicular bone
+Cuboid||^(left|right) cuboid bone$`],
  bmhead:['mark',`Foramen magnum||The big hole the spinal cord passes through
Occipital condyle|occipital condyles|Rests on the atlas, so the head can nod
External occipital protuberance|eop|The bump you can feel at the back of the head
Mastoid process||The bump behind the ear. The sternocleidomastoid attaches here
Styloid process of the temporal bone|styloid process of temporal; temporal styloid process|A thin spike below the ear, for muscles and ligaments of the tongue and throat
External acoustic meatus|external auditory meatus; external auditory canal; external acoustic canal|The ear canal
Mandibular fossa||The socket for the lower jaw
Zygomatic process|zygomatic process of the temporal bone|Joins the cheekbone to make the zygomatic arch
Internal acoustic meatus|internal auditory meatus; internal acoustic canal|Lets the facial and vestibulocochlear nerves through (VII and VIII)
Carotid canal|carotid foramen|Lets the internal carotid artery into the skull
Jugular foramen||A gap between two bones. The jugular vein leaves here, with nerves IX, X and XI
Sella turcica||The seat for the pituitary gland
Optic canal|optic foramen; optic foramina|Lets the optic nerve through (II)
Greater wing|greater wing of the sphenoid; greater wings|Forms part of the temple and the back of the eye socket
Lesser wing|lesser wing of the sphenoid; lesser wings|The shelf at the back of the front floor of the skull
Crista galli||A ridge where the falx cerebri, a fold around the brain, attaches
Cribriform plate|olfactory foramina|Has tiny holes for the smell nerves (I)
Perpendicular plate||Forms the upper part of the nasal septum
Middle nasal concha|nasal conchae; middle nasal conchae|A curled shelf inside the nose
Infraorbital foramen||A hole below the eye, for the infraorbital nerve and vessels
Supraorbital foramen|supraorbital notch|A hole or notch above the eye, for the supraorbital nerve
Palatine process|palatine process of the maxilla|Forms the front of the hard palate
Mental foramen||A hole near the chin, for the mental nerve
Mandibular condyle|condylar process; mandibular condyles; condylar head|The rounded end of the jaw that fits the skull
+Coronoid process of the mandible|mandibular coronoid process|Where the temporalis attaches
+Ramus of the mandible|mandibular ramus|The upright part of the jaw
+Mental protuberance||The point of the chin
+Supraorbital margin||The upper edge of the eye socket
+Hypoglossal canal||Lets the hypoglossal nerve through (XII)
+Foramen ovale||Lets the mandibular nerve through (V3)
+Foramen rotundum||Lets the maxillary nerve through (V2)
+Foramen spinosum||Lets the middle meningeal artery through
+Foramen lacerum||A jagged gap, filled with cartilage in life`],
  bmspine:['mark',`Vertebral body|centrum; body of the vertebra|The thick front part that carries weight
Vertebral foramen||The hole for the spinal cord, or its nerve roots lower down
Pedicle|pedicles|Joins the body to the arch
Lamina|laminae|The flat roof of the arch, at the back
Transverse process|transverse processes|Sticks out to the side, for muscles and ligaments
Spinous process|spinous processes|The bump you feel down the middle of the back
Transverse foramen|transverse foramina; foramen transversarium|Only in the neck. The vertebral artery runs through most of them
Dens|odontoid process|The peg on the axis that the atlas turns around
Superior costal facet|costal facet; articular facets|Where the head of a rib joins the body
Sacral promontory||The front lip at the top of the sacrum
Sacral foramina|anterior sacral foramina|Holes for the sacral nerves
Head of the rib|rib head|Joins the vertebral bodies
Tubercle of the rib|rib tubercle|Joins the transverse process
Jugular notch|suprasternal notch; sternal notch|The dip at the top of the sternum
+Transverse costal facet||Where the tubercle of a rib joins
+Superior articular process|superior articular surface; superior articular facet|Meets the vertebra above
+Inferior articular process|inferior articular surface; inferior articular facet|Meets the vertebra below
+Costal groove|subcostal groove|Shelters the vessels and nerve under each rib
+Sternal angle||Level with the second rib, so it is used to count ribs`],
  bmarm:['mark',`Sternal end|medial end of the clavicle|The blunt end that meets the sternum
Acromial end|lateral end of the clavicle|The flat end that meets the scapula
Spine of the scapula|scapular spine|The ridge across the back of the shoulder blade
Acromion|acromion process|The bony tip of the shoulder
Coracoid process||The hook at the front. Pectoralis minor attaches here
Glenoid cavity|glenoid fossa|The shallow socket for the head of the humerus
Supraspinous fossa||The hollow above the spine, for the supraspinatus
Infraspinous fossa||The hollow below the spine, for the infraspinatus
Subscapular fossa||The hollow at the front, for the subscapularis
Medial border|vertebral border; medial margin|The edge next to the spine
Inferior angle||The bottom tip of the shoulder blade
Head of the humerus|humeral head|The ball of the shoulder joint
Greater tubercle||Supraspinatus, infraspinatus and teres minor attach here
Lesser tubercle||The subscapularis attaches here
Anatomical neck||The groove right around the edge of the head
Surgical neck||Below the tubercles. It breaks often
Deltoid tuberosity||The rough patch where the deltoid attaches
Capitulum||The round knob that meets the radius
Trochlea||The spool that meets the ulna
Coronoid fossa||Takes the coronoid process of the ulna when the elbow bends
Olecranon fossa||Takes the olecranon when the elbow straightens
Head of the radius|radial head|A flat disc that spins at the elbow
Neck of the radius|radial neck|The narrow part just below the disc
Radial tuberosity||Where the biceps attaches
Styloid process of the radius|radial styloid process|The point on the thumb side of the wrist
Ulnar notch||Where the head of the ulna sits, at the wrist
Olecranon|olecranon process|The point of the elbow. The triceps attaches here
Coronoid process of the ulna|ulnar coronoid process|The front lip of the elbow socket
Trochlear notch|semilunar notch|The C-shaped socket that grips the humerus
Radial notch||Where the head of the radius sits, at the elbow
Head of the ulna|ulnar head|The small end, at the wrist
Styloid process of the ulna|ulnar styloid process|The point on the little finger side of the wrist
+Medial epicondyle||The bump the ulnar nerve runs behind. Hit it and your hand tingles
+Lateral epicondyle||Where the wrist and finger extensors begin
+Intertubercular groove|bicipital groove; intertubercular sulcus|Holds the long tendon of the biceps
+Radial groove|spiral groove|The radial nerve runs along it
+Lateral border|axillary border; lateral margin|The edge next to the armpit
+Superior angle||The top inner corner of the shoulder blade
+Scapular notch|suprascapular notch|The suprascapular nerve passes through`],
  bmleg:['mark',`Iliac crest||The top edge of the hip bone, where your hands rest
Anterior superior iliac spine|asis|The point at the front of the crest. The sartorius begins here
Anterior inferior iliac spine|aiis|The rectus femoris begins here
Greater sciatic notch||The sciatic nerve leaves the pelvis here
Ischial tuberosity||The bone you sit on. The hamstrings begin here
Ischial spine||A sharp point between the two sciatic notches
Acetabulum||The deep socket for the head of the femur
Obturator foramen||The big hole at the front of the hip bone, mostly closed by a membrane
Pubic symphysis surface|pubic symphysis; symphysis pubis|Where the two hip bones meet at the front
Auricular surface|sacroiliac joint surface|Where the hip bone meets the sacrum
Head of the femur|femoral head|The ball of the hip joint
Neck of the femur|femoral neck|Joins the ball to the shaft. Breaks here are called hip fractures
Fovea capitis|fovea|The pit on the head, for a small ligament
Greater trochanter||The big outer bump. Gluteus medius and minimus attach here
Lesser trochanter||The small inner bump. The iliopsoas attaches here
Linea aspera||The long ridge down the back, for the adductors and part of the quadriceps
Medial condyle of the femur|femoral medial condyle|The inner of the two big knobs at the knee
Lateral condyle of the femur|femoral lateral condyle|The outer of the two big knobs at the knee
Medial epicondyle of the femur|femoral medial epicondyle|The inner side bump, for the medial collateral ligament
Lateral epicondyle of the femur|femoral lateral epicondyle|The outer side bump, for the lateral collateral ligament
Patellar surface|patellar groove|The groove the kneecap slides in
Medial condyle of the tibia|tibial medial condyle|The inner half of the flat top of the shin bone
Lateral condyle of the tibia|tibial lateral condyle|The outer half of the flat top of the shin bone
Tibial tuberosity||The bump below the kneecap, where the patellar ligament attaches
Medial malleolus||The inner ankle bump
Head of the fibula|fibular head|The top knob. The common fibular nerve runs just below it
Lateral malleolus||The outer ankle bump
+Posterior superior iliac spine|psis|Under the dimple at the low back
+Lesser sciatic notch||The small notch below the ischial spine
+Iliac fossa||The smooth inner hollow, for the iliacus
+Pubic tubercle||The inguinal ligament attaches here
+Gluteal tuberosity||The rough patch where part of the gluteus maximus attaches
+Intertrochanteric line||The front ridge between the trochanters, for the iliofemoral ligament
+Intertrochanteric crest||The back ridge between the trochanters
+Intercondylar fossa|intercondylar notch|The gap at the back of the knee, for the cruciate ligaments
+Adductor tubercle||Part of the adductor magnus attaches here
+Anterior border of the tibia|anterior crest; anterior border|The sharp edge you feel down your shin
+Intercondylar eminence||The raised part between the two flat tops
+Calcaneal tuberosity|calcaneal tubercle|The heel. The Achilles tendon attaches here
+Sustentaculum tali||A shelf on the inner side that holds up the talus`],
  mhead:['muscle',`Frontalis|frontal belly; epicranius; occipitofrontalis|^frontal belly of occipitofrontalis$
Occipitalis|occipital belly|^occipital belly of occipitofrontalis$
Orbicularis oculi||^orbicularis oculi$
Orbicularis oris||^orbicularis oris$
Zygomaticus|zygomaticus major|^zygomaticus m|Pulls the corner of the mouth up, as in a smile
Buccinator||^buccinator$
Masseter||^masseter$
Temporalis||^temporalis$
Mentalis||^mentalis$
Platysma||^platysma$
Sternocleidomastoid|scm|^sternocleidomastoid$
Erector spinae|iliocostalis; longissimus; spinalis|^(iliocostalis|longissimus|spinalis)|Straightens the back and bends it to the side
Diaphragm||^diaphragm$
External intercostals|external intercostal|^external intercostal muscle$
Internal intercostals|internal intercostal|^internal intercostal muscle$
Rectus abdominis||^rectus abdominis$
External oblique|external abdominal oblique|^external oblique$
Internal oblique|internal abdominal oblique|^internal oblique$
Transversus abdominis|transverse abdominis|^transversus abdominis$
+Lateral pterygoid||^lateral pterygoid$
+Depressor anguli oris||^depressor anguli oris$
+Splenius capitis||^splenius capitis$
+Sternohyoid||^sternohyoid$
+Mylohyoid||^mylohyoid$
+Stylohyoid||^stylohyoid$
+Thyrohyoid||^thyrohyoid$
+Nasalis||^nasalis$`],
  marm:['muscle',`Trapezius||part of trapezius$|Lifts, pulls back and turns the shoulder blade
Deltoid||part of deltoid$|Lifts the arm out to the side
Pectoralis major|pec major|part of pectoralis major$|Pulls the arm across the chest and turns it in
Latissimus dorsi|lats|^latissimus dorsi$
Serratus anterior||^serratus anterior$
Rhomboids|rhomboid; rhomboid major; rhomboid minor|^rhomboid|Pull the shoulder blade back toward the spine
Teres major||^teres major$
Biceps brachii|biceps|head of biceps brachii$|Bends the elbow and turns the palm up
Triceps brachii|triceps|head of triceps brachii$|Straightens the elbow
Brachialis||^brachialis$
Brachioradialis||^brachioradialis$
Pronator teres||head of pronator teres$|Turns the palm down and helps bend the elbow
Supinator||^supinator$
Flexor carpi radialis|fcr|^flexor carpi radialis$
Flexor carpi ulnaris|fcu|head of flexor carpi ulnaris$|Bends the wrist and tilts it toward the little finger
Flexor digitorum superficialis|fds|^flexor digitorum superficialis$
Extensor carpi radialis longus|ecrl|^extensor carpi radialis longus$
Extensor digitorum||^extensor digitorum$
+Supraspinatus||^supraspinatus$
+Infraspinatus||^infraspinatus muscle$
+Subscapularis||^subscapularis$
+Teres minor||^teres minor$
+Pectoralis minor|pec minor|^pectoralis minor$
+Palmaris longus||^palmaris longus$
+Extensor carpi ulnaris|ecu|^extensor carpi ulnaris$`],
  mleg:['muscle',`Gluteus maximus||^gluteus maximus$
Gluteus medius||^gluteus medius$
Gluteus minimus||^gluteus minimus$
Psoas major|iliopsoas|^psoas major$
Sartorius||^sartorius$
Gracilis||^gracilis$
Adductor longus||^adductor longus$
Adductor magnus||^adductor magnus$
Rectus femoris|quadriceps|^rectus femoris$
Vastus lateralis||^vastus lateralis$
Vastus medialis||^vastus medialis$
Vastus intermedius||^vastus intermedius$
Biceps femoris|hamstrings; hamstring|head of biceps femoris$|Bends the knee and turns the leg out
Semitendinosus||^semitendinosus$
Semimembranosus||^semimembranosus$
Gastrocnemius|calf muscle|head of gastrocnemius$|Points the foot down and helps bend the knee
Soleus||^soleus$
Tibialis anterior||^tibialis anterior$
Fibularis longus|peroneus longus|^fibularis longus$
+Iliacus||^iliacus$
+Adductor brevis||^adductor brevis$
+Extensor digitorum longus|edl|^extensor digitorum longus$`],
  brain:['brain',`Frontal lobe||(superior|middle|inferior) frontal gyrus$|precentral gyrus$|orbital gyrus$|Planning, judgment and voluntary movement
Parietal lobe||postcentral gyrus$|superior parietal|supramarginal|angular gyrus$|Touch and body position
Temporal lobe||(superior|middle|inferior) temporal gyrus$|Hearing and understanding speech
Occipital lobe||occipital lobe$|Sight
Precentral gyrus|primary motor cortex|precentral gyrus$|Starts voluntary movement
Postcentral gyrus|primary somatosensory cortex|postcentral gyrus$|Receives touch from the body
Cerebellum||^cerebellum$|Balance and smooth, coordinated movement
Midbrain||^midbrain$
Pons||^pons$
Medulla oblongata|medulla|^medulla oblongata$|Sets heart rate, blood pressure and breathing
Thalamus||thalamus$|Relays almost all senses to the cortex
Hypothalamus||^hypothalamus$|Controls body temperature, hunger, thirst and the pituitary
Pituitary gland|pituitary; hypophysis|^pituitary gland$
Pineal gland|pineal body|^pineal body$|Releases melatonin
Corpus callosum||^corpus callosum$|Joins the two halves of the brain
Hippocampus||hippocampus$|Forms new memories
Amygdala||amygdala$|Fear and emotion
Lateral ventricles|lateral ventricle|lateral ventricle$
Third ventricle||^third ventricle$
Fourth ventricle||^fourth ventricle$
Optic chiasm||^optic chiasm$|Where half the fibers from each eye cross
+Cerebral aqueduct||^cerebral aqueduct$
+Caudate nucleus||caudate nucleus$
+Putamen||putamen$`],
  cranial:['text',`Olfactory nerve (I)|olfactory; cranial nerves||Smell
Optic nerve (II)|optic nerve||Sight
Oculomotor nerve (III)|oculomotor||Moves most of the eye, lifts the lid and narrows the pupil
Trochlear nerve (IV)|trochlear||Turns the eye down and in, through the superior oblique
Trigeminal nerve (V)|trigeminal||Feeling in the face, and chewing
Abducens nerve (VI)|abducens||Turns the eye outward
Facial nerve (VII)|facial nerve||Facial expression, and taste at the front of the tongue
Vestibulocochlear nerve (VIII)|vestibulocochlear||Hearing and balance
Glossopharyngeal nerve (IX)|glossopharyngeal||Taste at the back of the tongue, and feeling in the throat
Vagus nerve (X)|vagus||Slows the heart and works the gut
Accessory nerve (XI)|spinal accessory; accessory nerve||Turns the head and shrugs the shoulders
Hypoglossal nerve (XII)|hypoglossal||Moves the tongue`],
  nerves:['nerve',`Phrenic nerve||^phrenic nerve$|Works the diaphragm
Axillary nerve||^axillary nerve$|Lifts the arm to the side, through the deltoid
Musculocutaneous nerve||^musculocutaneous nerve$|Bends the elbow, through the biceps
Radial nerve||^radial nerve$|Straightens the elbow, wrist and fingers
Median nerve||^median nerve$|Most forearm flexors, and the thumb muscles
Ulnar nerve||^ulnar nerve$|Most small muscles of the hand
Femoral nerve||^femoral nerve$|Straightens the knee
Obturator nerve||^obturator nerve$|Pulls the thigh inward
Sciatic nerve||^sciatic nerve$|Splits into the tibial and common fibular nerves
Tibial nerve||^tibial nerve$|Points the foot down
Common fibular nerve|common peroneal|^common fibular nerve$|Crosses the neck of the fibula. Damage there causes foot drop`],
  terms:['text',`Superior|directional terms||Above, or closer to the head
Inferior|||Below, or closer to the feet
Anterior|ventral||Toward the front of the body
Posterior|dorsal||Toward the back of the body
Medial|||Closer to the midline
Lateral|||Farther from the midline
Proximal|||On a limb: closer to the trunk
Distal|||On a limb: farther from the trunk
Superficial|||Closer to the skin
Deep|||Farther from the skin
Sagittal plane|sagittal||Cuts the body into left and right parts
Frontal plane|coronal||Cuts the body into front and back parts
Transverse plane|horizontal plane||Cuts the body into upper and lower parts`],
  moves:['text',`Flexion|movements at joints||Bending: makes the angle at a joint smaller
Extension|||Straightening: makes the angle at a joint larger
Abduction|||Moves a limb away from the midline
Adduction|||Moves a limb toward the midline
Medial rotation|internal rotation||Turns a limb in toward the midline
Lateral rotation|external rotation||Turns a limb away from the midline
Pronation|||Turns the palm down or back
Supination|||Turns the palm up or forward
Dorsiflexion|||Pulls the foot up toward the shin
Plantar flexion|||Points the foot down
Inversion|||Turns the sole inward
Eversion|||Turns the sole outward`],
  hormones:['text',`Insulin|hormones||Lowers blood sugar. Made in the pancreas
Glucagon|||Raises blood sugar. Made in the pancreas
Cortisol|||Stress hormone from the adrenal cortex
Aldosterone|||Keeps sodium and loses potassium. Made in the adrenal cortex
Epinephrine|adrenaline||Fight or flight. Made in the adrenal medulla
Thyroid hormone (T3 and T4)|thyroxine; thyroid||Sets the pace of metabolism
Parathyroid hormone|pth; parathyroid||Raises blood calcium
Calcitonin|||Lowers blood calcium. Made in the thyroid
Growth hormone|||Growth of bone and tissue. Made in the anterior pituitary
Prolactin|||Makes milk. Made in the anterior pituitary
Oxytocin|||Contracts the uterus and lets milk out
Antidiuretic hormone|adh; vasopressin||Tells the kidney to keep water
Melatonin|||Sleep and wake. Made in the pineal gland`],
  glands:['organ',`Pituitary gland|pituitary; hypophysis|brain:^pituitary gland$
Hypothalamus||brain:^hypothalamus$|Controls the pituitary
Pineal gland|pineal|brain:^pineal body$|Releases melatonin
Thymus||lobe of thymus$|Where T cells mature
Adrenal gland|suprarenal|adrenal gland$|Makes cortisol and epinephrine
Pancreas||^(pancreas|parenchyma of pancreas)$|Makes insulin and glucagon
Ovary||f:ovary$|Makes estrogen and progesterone
Testis|testes|testis$|Makes testosterone`],
  heart:['organ',`Right atrium|atria|heart:^wall of right atrium$|Receives blood from the body
Left atrium||heart:^wall of left atrium$|Receives blood from the lungs
Ventricles|right ventricle; left ventricle|heart:^wall of ventricle$|Pump blood out to the lungs and the body
Tricuspid valve|tricuspid|heart:leaflet of tricuspid valve$|Between the right atrium and right ventricle
Mitral valve|bicuspid valve; mitral|heart:leaflet of mitral valve$|Between the left atrium and left ventricle
Pulmonary valve|pulmonary semilunar|heart:cusp of pulmonary valve$|Between the right ventricle and the pulmonary trunk
Aortic valve|aortic semilunar|heart:cusp of aortic valve$|Between the left ventricle and the aorta
Papillary muscles|papillary muscle|heart:papillary muscle of|Pull on the cords that hold the valves shut
Ascending aorta||heart:^ascending aorta$
Pulmonary trunk||heart:^pulmonary trunk$|Carries blood low in oxygen to the lungs
Superior vena cava|svc|heart:^superior vena cava$|Brings blood back from the head and arms
Inferior vena cava|ivc|heart:^inferior vena cava$|Brings blood back from the lower body
+Left anterior descending artery|lad; anterior interventricular|heart:^trunk of anterior interventricular branch`],
  arteries:['organ',`Arch of aorta|aortic arch|artery:^arch of aorta$
Brachiocephalic artery|brachiocephalic trunk|artery:^brachiocephalic artery$
Common carotid artery|carotid|artery:^(left|right) common carotid artery$
Subclavian artery||artery:^(left|right) subclavian artery$
Axillary artery||artery:^(left|right) axillary artery$
Brachial artery||artery:^(left|right) brachial artery$|Where blood pressure is usually measured
Radial artery||artery:^(left|right) radial artery$|The pulse on the thumb side of the wrist
Ulnar artery||artery:^(left|right) ulnar artery$
Thoracic aorta||artery:^descending thoracic aorta$
Abdominal aorta||artery:^abdominal aorta$
Celiac trunk||artery:^celiac (artery|trunk)$
Superior mesenteric artery|sma|artery:superior mesenteric artery$
Renal artery||artery:^(left|right|trunk of (left|right)) renal artery$
Common iliac artery||artery:^(left|right) common iliac artery$
Femoral artery||artery:^(left|right) femoral artery$|The pulse in the groin
Popliteal artery||artery:^(left|right) popliteal artery$|The pulse behind the knee
Posterior tibial artery||artery:^(left|right) posterior tibial artery$|The pulse behind the inner ankle
Dorsalis pedis artery|dorsalis pedis|artery:dorsalis pedis artery$|The pulse on top of the foot`],
  veins:['organ',`Internal jugular vein|jugular|vein:internal jugular vein$
Subclavian vein||vein:^(left|right) subclavian vein$
Cephalic vein||vein:^(left|right) cephalic vein$
Basilic vein||vein:^(left|right) basilic vein$
Median cubital vein||vein:^(left|right) median cubital vein$|The usual vein for drawing blood
Superior vena cava|svc|vein:^superior vena cava$
Inferior vena cava|ivc|vein:^inferior vena cava$
Hepatic portal vein|portal vein|vein:^hepatic portal vein$|Carries blood from the gut to the liver
Femoral vein||vein:^(left|right) femoral vein$
Great saphenous vein||vein:^(left|right) great saphenous vein$`],
  lymph:['organ',`Spleen||^spleen$|Filters blood and clears old red cells
Thymus||lobe of thymus$|Where T cells mature`],
  resp:['organ',`Epiglottis||^epiglottis$|Covers the airway when you swallow
Thyroid cartilage|larynx; adam's apple|^thyroid cartilage$
Cricoid cartilage||^cricoid cartilage$
Trachea|windpipe|^trachea$
Right main bronchus|primary bronchi; bronchi|^right main bronchus|Wider and steeper, so inhaled objects often land here
Left main bronchus||^left main bronchus$
Right upper lobe||^upper lobe of right lung$
Right middle lobe||^middle lobe of right lung$
Right lower lobe||^lower lobe of right lung$
Left upper lobe||^upper lobe of left lung$
Left lower lobe||^lower lobe of left lung$`],
  digest:['organ',`Tongue||^tongue$
Submandibular gland|salivary glands|submandibular gland$
Esophagus||^esophagus$|Carries food to the stomach
Stomach||^stomach$|Makes acid and starts breaking down protein
Duodenum||^duodenum$|Where bile and pancreatic juice enter
Jejunum||of jejunum$|Absorbs most nutrients
Ileum||of ileum$|Absorbs vitamin B12 and bile salts
Appendix||^appendix$
Ascending colon|large intestine|^ascending colon$
Transverse colon||^transverse colon$
Descending colon||^descending colon$
Rectum||^rectum$
Liver||^(liver segment|caudate lobe of liver)|Makes bile
Gallbladder||^gallbladder$|Stores bile
Pancreas||^(pancreas|parenchyma of pancreas)$|Makes digestive enzymes and insulin
+Sublingual gland||sublingual gland$
+Common hepatic duct||^common hepatic duct$
+Cystic duct||^cystic duct$`],
  urine:['organ',`Kidney|kidneys|^(left|right) kidney$|Filters blood and makes urine
Ureter||^(left|right) ureter$|Carries urine to the bladder
Urinary bladder|bladder|^urinary bladder$|Stores urine
Urethra||^urethra$|Carries urine out of the body
Adrenal gland||adrenal gland$|Sits on top of the kidney
Renal artery||artery:^(left|right|trunk of (left|right)) renal artery$`],
  male:['organ',`Testis|testes|testis$|Makes sperm and testosterone
Epididymis||epididymis$|Stores sperm while they mature
Ductus deferens|vas deferens; deferent duct|deferent duct$|Carries sperm up from the scrotum
Seminal vesicle|seminal gland|seminal vesicle$|Makes most of the fluid in semen
Prostate|prostate gland|^prostate$|Surrounds the urethra below the bladder`],
  female:['organ',`Ovary|ovaries|f:ovary$|Releases eggs and makes estrogen
Uterine tube|fallopian tube|f:uterine tube$|Where fertilization usually happens
Uterus||f:^uterus$|Where a pregnancy grows
Cervix||f:^cervix$|The lower opening of the uterus
Vagina||f:^vagina$
+Broad ligament||f:^broad ligament$`]
};
/* Units: [id, name, sets, words that mean this unit in a syllabus, what the app does not teach here, disease group, place to look]. */
const COURSES_={
  ap1:{name:'A&P I',who:'Nursing, PT, OT, sonography, dental hygiene, pre-health',units:[
    ['terms','Body plan and terms',['terms'],/anatomical (position|terms|terminology)|directional|body (plan|cavit|organization)|language of anatomy|terminology|organi[sz]ation of the (human )?body|introduction to (the )?(human body|a&p|anatomy)|levels of organi[sz]ation/i,'Body cavities, membranes and homeostasis.'],
    ['cells','Chemistry and cells',[],/chemistry|\bcells?\b(?! respiration)|cytology|membrane (transport|potential)|organelle|\bdna\b|protein synthesis|mitosis|biomolecule/i,'All of it. This is chemistry and biology, not anatomy.'],
    ['tissue','Tissues and skin',[],/tissues?\b(?!.*(skeletal|muscle|nerv))|histolog|integument|\bskin\b/i,'All of it. There is no microscope view of tissue or skin here.'],
    ['axial','Bones: skull, spine and chest',['axial'],/axial|skull|vertebra|bones? of the (head|face)|thoracic cage|skelet|\bbones?\b|osteology/i,'Bone tissue and bone growth. The coccyx is only in the female body.','Bones and joints'],
    ['bm1','Bone markings: skull, spine and chest',['bmhead','bmspine'],/axial|skull|vertebra|bones? of the (head|face)|thoracic cage|skelet|bone markings?|\bbones?\b|osteology/i,'Sutures, the sinuses, and telling true, false and floating ribs apart.','Bones and joints'],
    ['limbs','Bones: arms and legs',['limbs'],/appendicular|pectoral girdle|pelvic girdle|(arm|leg|limb|hand|foot) bones|skelet|\bbones?\b|osteology/i,'How to tell a left bone from a right one.','Bones and joints'],
    ['bm2','Bone markings: arms and legs',['bmarm','bmleg'],/appendicular|pectoral girdle|pelvic girdle|(arm|leg|limb|hand|foot) bones|skelet|bone markings?|\bbones?\b|osteology/i,'How to tell a left bone from a right one.','Bones and joints'],
    ['joints','Joints and movement',['moves'],/joints?\b|articulation|body movements/i,'Types of joint, and the parts inside a joint.','Bones and joints',['move','Move the joints']],
    ['mhead','Muscles: head, neck and trunk',['mhead'],/muscl|muscular/i,'Muscle tissue and how a muscle contracts (sarcomere, actin, myosin).','Muscles and tendons'],
    ['marm','Muscles: shoulder and arm',['marm'],/muscl|muscular/i,'Muscle tissue and how a muscle contracts.','Muscles and tendons'],
    ['mleg','Muscles: hip and leg',['mleg'],/muscl|muscular/i,'Muscle tissue and how a muscle contracts.','Muscles and tendons'],
    ['brain','Brain and cranial nerves',['brain','cranial'],/\bbrain\b|cranial nerve|central nervous|\bcns\b|nervous system/i,'Neurons, glia, action potentials and the meninges.','Brain and cord',['neuro','Damage the brain and cord']],
    ['cord','Spinal cord and nerves',['nerves'],/spinal (cord|nerve)|peripheral nerv|\bpns\b|reflex|nervous system|plexus/i,'Reflex arcs in detail, and the autonomic nervous system.','Nerves',['cut','Cut a nerve']],
    ['senses','Special senses',[],/special sense|sensory|\beyes?\b|\bears?\b|olfact|gustat|vision|hearing|\bsenses?\b/i,'The parts of the eye and ear. They are not in this 3D body, only the muscles that move the eye.','Eye and ear']]},
  ap2:{name:'A&P II',who:'Nursing, PT, OT, sonography, dental hygiene, pre-health',units:[
    ['endo','Endocrine system',['glands','hormones'],/endocrin|hormone/i,'How hormones act on cells. The thyroid and parathyroids are not in this 3D body.','Glands and hormones',['inside','See the organs']],
    ['blood','Blood',[],/\bblood\b(?! (vessel|pressure|flow))|hematolog/i,'All of it: blood cells, clotting and blood types.'],
    ['heart','Heart',['heart'],/\bheart\b|cardiac|cardiovascular|\becg\b|\bekg\b/i,'ECG, the cardiac cycle and cardiac output.','Heart and vessels',['inside','See the beating heart']],
    ['vessels','Blood vessels',['arteries','veins'],/vessels?\b|vascular(?!.*heart)|circulation|arter(y|ies)|\bveins?\b|blood pressure|hemodynamic/i,'Vessel walls, capillary exchange and blood pressure control.','Heart and vessels',['artery','Block an artery']],
    ['lymph','Lymph and immunity',['lymph'],/lymph|immun/i,'Almost all of it: lymph nodes, tonsils, and every immune cell and response.','Whole body'],
    ['resp','Respiratory system',['resp'],/respirat|\blungs?\b|breathing|gas exchange|ventilation/i,'Lung volumes, gas exchange, and the nose and sinuses.','Lungs and airway',['inside','See the lungs']],
    ['digest','Digestive system',['digest'],/digest|\bgi\b|gastro|stomach|intestin|liver|abdominal viscera/i,'Enzymes, absorption in detail, and the layers of the gut wall.','Stomach, bowel and liver',['inside','See the organs']],
    ['metab','Metabolism and nutrition',[],/metaboli|nutrition/i,'All of it.'],
    ['urine','Urinary system',['urine'],/urinary|\brenal\b|kidney|glomerul|tubular/i,'The nephron, filtration and how urine is made.','Kidneys and bladder',['inside','See the kidneys']],
    ['fluid','Fluids, electrolytes and acid-base',[],/electrolyte|acid.?base|fluid balance|water balance/i,'All of it.'],
    ['repro','Reproductive system',['male','female'],/reproduct|\bmale\b|\bfemale\b|gonad/i,'The menstrual cycle, sperm and egg production, and hormones over time.','Female organs and breast',['inside','See the organs']],
    ['dev','Pregnancy and development',[],/pregnan|development|embryo|fetal|heredity/i,'All of it.']]},
  gross:{name:'Gross anatomy',who:'Medical, PA, PT and dental school',units:[
    ['back','Back',['@back','bmspine'],/\bback\b|vertebral column|suboccipital/i,'Fascia and the layers of the meninges.','Bones and joints',['neuro','Damage the cord and discs']],
    ['upper','Upper limb',['@upper limb','nerves:arm','bmarm'],/upper (limb|extremit)|axilla|brachial|forearm|\bhand\b|cubital|\bpalm\b|shoulder|\barm\b/i,'Fascia, compartments and joint ligaments.','Nerves',['cut','Cut a nerve']],
    ['thorax','Thorax',['heart','resp','@thorax'],/thorax|thoracic wall|\bheart\b|mediastin|\blungs?\b|\bchest\b/i,'The parts of the mediastinum, pleural reflections and embryology.','Heart and vessels',['inside','See the organs']],
    ['abdomen','Abdomen',['digest','urine','@abdomen'],/abdom|inguinal|peritone|posterior abdominal/i,'Peritoneal folds and spaces, and embryology.','Stomach, bowel and liver',['inside','See the organs']],
    ['pelvis','Pelvis and perineum',['male','female','@pelvis','bone:Hip bone'],/pelvi|perineum|ischioanal/i,'Fascia, spaces and pelvic ligaments.','Male organs',['inside','See the organs']],
    ['lower','Lower limb',['@lower limb','nerves:leg','bmleg'],/lower (limb|extremit)|thigh|gluteal|popliteal|\bfoot\b|\bleg\b/i,'Fascia, compartments and joint ligaments.','Nerves',['cut','Cut a nerve']],
    ['head','Head and neck',['axial','bmhead','@head','cranial'],/head (and|&) neck|\bface\b|orbit|infratemporal|pharynx|larynx|oral cavity|nasal cavity|\bskull\b|\bneck\b/i,'Sinuses, and the eye and ear.','Eye and ear'],
    ['neuro','Neuroanatomy',['brain'],/neuroanatomy|\bbrain\b|cranial cavity|central nervous|spinal cord/i,'Most tracts and nuclei by name.','Brain and cord',['neuro','Damage the brain and cord']]]}
};

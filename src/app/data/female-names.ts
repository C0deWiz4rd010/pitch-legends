/**
 * First names the name library files under no sex although only women bear them: nearly all from its English list, the last ones from the French
 * and the German one. Names men bear as well (Kim, Robin, Jamie …) are not here. Needed for saves from before all persons in the game were men.
 */
export const UNFILED_FEMALE_NAMES: ReadonlySet<string> = new Set(`
  Aaliyah Abagail Abbey Abbie Abbigail Abby Abigail Abigale Abigayle Adah Adaline Addie Adela Adele Adelia Adeline Adell Adella Adelle Adriana Adrianna Aglae
  Agustina Aida Aileen Aimee Aisha Aiyana Alaina Alana Alanis Alanna Alayna Alba Albertha Albina Alda Aleen Alejandra Alena Alene Alessandra Alessia Aletha
  Alexa Alexandrea Alexandria Alexandrine Alexane Alexanne Alexys Alfreda Alia Alisa Alisha Alivia Aliya Aliyah Aliza Allene Allie Althea Alvena Alvera Alverta
  Alvina Alyce Alycia Alysa Alysha Alyson Alysson Amalia Amara Amaya Amelie Amely America Amie Amina Amira Amiya Amparo Amya Anabel Anabelle Anahi Anais
  Anastasia Andreane Andreanne Angeline Angelita Anika Anissa Aniya Aniyah Anjali Annabel Annabell Annabelle Annalise Annamae Annamarie Annetta Ansley Antonetta
  Antonette Antonietta Antonina Anya Araceli Aracely Ardella Ardith Arely Ariane Arianna Arielle Arvilla Aryanna Asha Ashlee Ashleigh Ashly Ashlynn Ashtyn
  Assunta Astrid Athena Aubree Audra Audreanne Augusta Aurelia Aurelie Aurore Autumn Ava Ayana Ayla Aylin Bailee Baylee Beaulah Bella Belle Berenice Bernadine
  Berneice Berniece Bernita Berta Bette Bettie Bettye Bianka Birdie Bonita Breana Breanna Breanne Brenna Bria Briana Brianne Bridgette Bridie Brielle Brigitte
  Brionna Brisa Britney Brooklyn Bryana Bulah Caitlyn Caleigh Cali Calista Callie Camila Camilla Camylle Candida Cara Carissa Carlee Carli Carlie Carlotta
  Carmela Carmella Carolanne Carolina Carolyne Casandra Cassandre Cassie Catalina Caterina Catharine Cathrine Cathryn Cayla Cecile Celestine Celine Chanel
  Chanelle Charity Chasity Chaya Chelsey Chelsie Cheyanne Cheyenne Chloe Christa Christelle Christiana Chyna Ciara Cierra Citlalli Clarabelle Clare Clarissa
  Claudine Clementina Clementine Cleora Cleta Clotilde Consuelo Coralie Cordelia Cordia Cordie Corene Corine Corrine Creola Cristal Crystel Cydney Dagmar Dahlia
  Daija Daisha Damaris Daniela Daniella Danika Danyka Daphne Daphnee Daphney Dariana Dasia Dayana Dayna Deja Dejah Delfina Delilah Delpha Delphia Delphine Dena
  Destany Destinee Destiney Destini Destiny Dina Dolly Domenica Dorcas Dorothea Dorris Dortha Dorthy Dovie Dulce Earlene Earline Earnestine Ebba Edwina Edyth
  Edythe Effie Elaina Elda Eldora Eleanora Eleanore Electa Elenor Elenora Eleonore Elfrieda Eliane Elinor Elinore Elisabeth Elise Elissa Eliza Ellie Elmira Elna
  Elnora Elody Eloisa Elouise Elta Elva Elvera Elyse Elyssa Elza Emelia Emelie Emely Emie Emilia Emilie Emmalee Emmanuelle Emmie Emmy Ena Enid Enola Ericka Erna
  Ernestina Eryn Esmeralda Esperanza Esta Estefania Estella Estrella Etha Ethelyn Ethyl Ettie Eudora Eugenia Eulah Eulalia Euna Evalyn Evangeline Eve Eveline
  Evie Fabiola Fae Fanny Fatima Fay Felicita Felicity Felipa Fern Ferne Filomena Fiona Flavie Fleta Flo Florida Florine Flossie Francesca Francisca Frederique
  Freeda Freida Frida Frieda Gabriella Gabrielle Genoveva Georgette Georgiana Georgianna Gerda Germaine Gia Gilda Gillian Giovanna Gisselle Gladyce Glenna Golda
  Gracie Graciela Grayce Gregoria Greta Guadalupe Gudrun Gussie Hailee Hailey Hailie Haleigh Haley Halie Halle Hallie Hanna Harmony Hassie Haylee Hayley Haylie
  Hazle Heaven Helena Helene Helga Hellen Heloise Henriette Hermina Herminia Herta Hertha Hester Hettie Hildegard Hilma Hollie Hortense Hulda Icie Idell Idella
  Ila Ilene Iliana Ima Imani Imelda Imogene Ines Isabell Isabella Isabelle Isobel Itzel Iva Ivah Ivy Izabella Jacinthe Jackeline Jacklyn Jaclyn Jacynthe Jada
  Jade Jaida Jailyn Jakayla Janae Janelle Janessa Janiya Jannie Jany Jaquelin Jaqueline Jasmin Jaunita Jayda Jayde Jayne Jazlyn Jazmin Jazmyn Jazmyne Jeanie
  Jena Jenifer Jennyfer Jessika Jessyca Jillian Joana Joanie Joannie Joanny Joany Jocelyn Joelle Jolie Josefa Josiane Josianne Josie Juliana Julianne Juliet
  Justina Justine Kaci Kacie Kaela Kaelyn Kaia Kailee Kailey Kailyn Kaitlin Kaitlyn Kaleigh Kaley Kallie Kamille Karelle Kariane Karianne Karina Karine Karlee
  Karley Karli Karlie Karolann Kasandra Kassandra Katarina Katelin Katelyn Katelynn Katharina Katheryn Kathlyn Kathryne Katlyn Katlynn Katrine Kattie Kaylah
  Kaylee Kayleigh Kayley Kayli Kaylie Kaylin Keara Keeley Keely Keira Kelsi Kelsie Kenna Kennedi Kiana Kianna Kiara Kiarra Kiera Kira Kirsten Kirstin Kitty
  Krystel Krystina Kyla Kylee Kyleigh Kylie Kyra Lacey Laila Laisha Laney Larissa Lauretta Lauriane Laurianne Laurine Lauryn Lavada Laverna Lavina Lavinia
  Lavonne Layla Lea Leann Leanna Leanne Leatha Leda Leila Leilani Lelah Lelia Lempi Lenna Lenora Lenore Leola Leonie Leonor Leonora Leora Lera Lessie Leta Letha
  Letitia Lexi Lexie Lia Liana Libbie Libby Lilian Liliana Liliane Lilla Lilliana Lilly Lily Lilyan Lina Linnea Lisette Litzy Liza Lizeth Lizzie Lolita Loma
  Loraine Lorenza Lorine Lorna Lottie Louisa Lourdes Louvenia Lucie Lucienne Lucile Lucinda Luella Luisa Lulu Luna Lura Lurline Lyda Lyla Lysanne Mabelle Macey
  Maci Macie Macy Madaline Madalyn Maddison Madelyn Madelynn Madge Madie Madilyn Madisen Madison Madisyn Madonna Madyson Maegan Maeve Mafalda Magali Magdalen
  Magdalena Magnolia Maia Maida Maiya Makayla Makenna Makenzie Malika Malinda Mallie Mallory Malvina Manuela Mara Marcelina Marcelle Margarete Margarett
  Margaretta Margarette Marge Margot Margret Mariah Mariam Mariana Mariane Marianna Maribel Mariela Marielle Marietta Marilie Marilou Marilyne Marina Marisa
  Marisol Maritza Marjolaine Marjory Marlee Marlen Martina Martine Maryam Maryjane Maryse Mathilde Matilda Matilde Maud Maude Maudie Maurine Mavis Maximillia
  Maya Maybell Maybelle Maye Maymie Mayra Mazie Mckayla Mckenna Meagan Meaghan Meda Megane Meggie Melany Melisa Mellie Melvina Melyna Melyssa Mertie Mia Micaela
  Michaela Mikayla Millie Mina Minerva Mireille Mireya Mittie Modesta Mollie Monserrat Moriah Mossie Mozelle Mya Myah Mylene Myriam Myrna Myrtice Myrtie Myrtis
  Nadia Nannie Naomie Natalia Nayeli Nedra Neha Nelda Nella Nelle Neoma Neva Nia Nicolette Noelia Noemi Noemie Noemy Nola Nona Norene Novella Nya Nyah Nyasia
  Oceane Octavia Odessa Ofelia Oleta Oma Onie Ophelia Orpha Otilia Ottilie Ozella Paige Palma Pansy Pascale Patience Pattie Pearlie Pearline Peggie Penelope
  Petra Phoebe Piper Polly Precious Princess Prudence Queen Queenie Rachelle Raegan Rafaela Raina Raphaelle Reanna Reba Rebeca Rebeka Rebekah Reina Ressie Reta
  Retha Retta Reva Reyna Rhea Rhianna Rhiannon Rhoda Rocio Roma Rosalee Rosalia Rosalind Rosalinda Rosalyn Rosamond Rosanna Rosella Roselyn Rosetta Rosina
  Roslyn Rowena Roxane Rozella Rubie Rubye Ruthe Ruthie Ryann Rylee Ryleigh Sabina Sabryna Sadye Saige Sallie Salma Samanta Samara Sandrine Santina Sarai Sarina
  Savanah Savanna Savannah Scarlett Selena Selina Serena Serenity Shaina Shakira Shana Shanel Shanelle Shania Shanie Shaniya Shanna Shanny Shany Shaylee Shayna
  Shyann Shyanne Sibyl Sienna Sierra Sigrid Sister Skyla Sofia Soledad Stefanie Stephania Stephany Summer Susana Susanna Syble Sydnee Sydni Sydnie Talia Tamia
  Tania Taryn Tatyana Taya Tess Tessie Thalia Thea Theodora Therese Theresia Thora Tia Tiana Tianna Tiara Tierra Tomasa Tressa Tressie Treva Trisha Trudie
  Trycia Twila Tyra Una Ursula Vada Valentina Vallie Veda Velda Vella Velva Vena Verda Verdie Vergie Verla Vernice Verona Vesta Vicenta Vida Vilma Vincenza
  Violette Virgie Virginie Vita Viva Viviane Vivianne Vivienne Wava Wilhelmine Willa Winnifred Winona Yadira Yasmeen Yasmin Yasmine Yazmin Yesenia Yessenia
  Yoshiko Zaria Zelda Zella Zelma Zena Zetta Zita Zoe Zoey Zoie Zoila Zola Zora Zula
  Anne Arsinoé Cassandre Constance Céleste Ecrin Isabeau Scholastique
`.trim().split(/\s+/));
